const { pool, transaction } = require('./db');
const { HttpError, username, token, tokenDigest, hashPassword, rateKey } = require('./security');

const invalidLink = () => new HttpError(400, 'El enlace no está disponible. Pide uno nuevo al administrador.');
const validId = value => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value);

async function limit(key, max, seconds, secret) {
  const { rows } = await pool.query(`
    INSERT INTO vulkan_auth.rate_limits AS r (key, hits, expires_at)
    VALUES ($1, 1, clock_timestamp() + $2 * interval '1 second')
    ON CONFLICT (key) DO UPDATE SET
      hits = CASE WHEN r.expires_at <= clock_timestamp() THEN 1 ELSE least(r.hits + 1, 100000) END,
      expires_at = CASE WHEN r.expires_at <= clock_timestamp()
        THEN clock_timestamp() + $2 * interval '1 second' ELSE r.expires_at END
    RETURNING hits`, [rateKey(key, secret), seconds]);
  if (rows[0].hits > max) throw new HttpError(429, 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.');
}

async function revokeSessions(client, userId) {
  await client.query('DELETE FROM vulkan_auth.access_sessions WHERE user_id = $1', [userId]);
  await client.query("DELETE FROM vulkan_auth.sessions WHERE sess #>> '{passport,user,id}' = $1", [userId]);
}

async function changePassword(client, userId, hash) {
  await client.query(`UPDATE vulkan_auth.users SET password_hash = $2, auth_version = auth_version + 1 WHERE id = $1`, [userId, hash]);
  await revokeSessions(client, userId);
  await client.query(`UPDATE vulkan_auth.links SET revoked_at = clock_timestamp()
    WHERE target_user_id = $1 AND used_at IS NULL AND revoked_at IS NULL`, [userId]);
}

async function consumeLink(kind, value, name, newPassword) {
  const tokenHash = tokenDigest(value);
  const normalized = kind === 'register' ? username(name) : null;
  // Rechazar enlaces inválidos antes de pagar el hash, sin consumirlos.
  const preliminary = await pool.query(`SELECT id FROM vulkan_auth.links
    WHERE token_hash = $1 AND kind = $2 AND used_at IS NULL AND revoked_at IS NULL AND expires_at > clock_timestamp()`, [tokenHash, kind]);
  if (!preliminary.rowCount) throw invalidLink();
  const hash = await hashPassword(newPassword);
  try {
    return await transaction(async client => {
      // Serializa recuperación, creación y cancelación; evita invertir el orden
      // de bloqueos de enlace/cuenta entre estas operaciones poco frecuentes.
      await client.query('SELECT pg_advisory_xact_lock(81641)');
      const { rows } = await client.query(`SELECT * FROM vulkan_auth.links
        WHERE token_hash = $1 AND kind = $2 FOR UPDATE`, [tokenHash, kind]);
      const link = rows[0];
      if (!link) throw invalidLink();
      const available = await client.query(`SELECT id FROM vulkan_auth.links WHERE id = $1
        AND used_at IS NULL AND revoked_at IS NULL AND expires_at > clock_timestamp()`, [link.id]);
      if (!available.rowCount) throw invalidLink();
      let user;
      if (kind === 'register') {
        const created = await client.query(`INSERT INTO vulkan_auth.users (username, password_hash)
          VALUES ($1, $2) RETURNING id, username, role, auth_version`, [normalized, hash]);
        user = created.rows[0];
      } else {
        const found = await client.query(`SELECT id, active FROM vulkan_auth.users WHERE id = $1 FOR UPDATE`, [link.target_user_id]);
        if (!found.rows[0]?.active) throw invalidLink();
        // Marcar usado primero evita que changePassword lo marque revocado.
        await client.query('UPDATE vulkan_auth.links SET used_at = clock_timestamp() WHERE id = $1', [link.id]);
        await changePassword(client, link.target_user_id, hash);
      }
      const consumed = await client.query(`UPDATE vulkan_auth.links SET used_at = clock_timestamp()
        WHERE id = $1 AND expires_at > clock_timestamp() RETURNING id`, [link.id]);
      if (!consumed.rowCount) throw invalidLink();
      return user;
    });
  } catch (error) {
    if (error.code === '23505') throw new HttpError(409, 'Ese nombre de usuario ya está ocupado. El enlace sigue disponible.');
    throw error;
  }
}

async function assertAdmin(client, actor) {
  const { rowCount } = await client.query(`SELECT id FROM vulkan_auth.users
    WHERE id = $1 AND active AND role = 'admin' AND auth_version = $2 FOR UPDATE`, [actor.id, actor.auth_version]);
  if (!rowCount) throw new HttpError(403, 'Acceso administrativo no disponible.');
  const access = await client.query(`SELECT sid_hash FROM vulkan_auth.access_sessions
    WHERE sid_hash = $1 AND user_id = $2 AND auth_version = $3
    AND last_activity > clock_timestamp() - interval '2 hours'`, [actor.sessionHash, actor.id, actor.auth_version]);
  if (!access.rowCount) throw new HttpError(401, 'Tu sesión terminó. Vuelve a entrar.');
}

async function createLink(actor, { kind, label, targetUserId }) {
  if (!['register', 'recover'].includes(kind) || typeof label !== 'string' || !label.trim() || label.trim().length > 80) {
    throw new HttpError(400, 'Indica el tipo de enlace y una referencia de hasta 80 caracteres.');
  }
  if (kind === 'recover' && !validId(targetUserId)) {
    throw new HttpError(400, 'Selecciona la cuenta que deseas recuperar.');
  }
  const rawToken = token();
  const link = await transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(81641)');
    await assertAdmin(client, actor);
    if (kind === 'recover') {
      const target = await client.query('SELECT id FROM vulkan_auth.users WHERE id = $1 AND active FOR UPDATE', [targetUserId]);
      if (!target.rowCount) throw new HttpError(404, 'Cuenta no disponible.');
      await client.query(`UPDATE vulkan_auth.links SET revoked_at = clock_timestamp()
        WHERE target_user_id = $1 AND used_at IS NULL AND revoked_at IS NULL`, [targetUserId]);
    }
    const created = await client.query(`INSERT INTO vulkan_auth.links (token_hash, kind, label, target_user_id, created_by)
      VALUES ($1, $2, $3, $4, $5) RETURNING id, kind, label, expires_at`,
    [tokenDigest(rawToken), kind, label.trim(), kind === 'recover' ? targetUserId : null, actor.id]);
    return created.rows[0];
  });
  return { ...link, token: rawToken };
}

async function cancelLink(actor, id) {
  if (!validId(id)) throw new HttpError(400, 'Enlace no válido.');
  await transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(81641)');
    await assertAdmin(client, actor);
    await client.query(`UPDATE vulkan_auth.links SET revoked_at = clock_timestamp()
      WHERE id = $1 AND used_at IS NULL AND revoked_at IS NULL`, [id]);
  });
}

module.exports = { limit, consumeLink, createLink, cancelLink, changePassword, revokeSessions };
