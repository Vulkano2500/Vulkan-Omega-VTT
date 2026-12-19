const express = require('express');
const session = require('express-session');
const PgStore = require('connect-pg-simple')(session);
const { Passport } = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const path = require('node:path');
const { pool } = require('./db');
const { IDLE_MS, WARNING_MS, HttpError, username, usernameKey, token, tokenDigest, digest, equal, verifyPassword, publicUser } = require('./security');
const { limit, consumeLink, createLink, cancelLink } = require('./accounts');

const app = express();
const passport = new Passport();
const production = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
const origin = new URL(process.env.APP_ORIGIN).origin;
const secret = process.env.SESSION_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('SESSION_SECRET debe contener al menos 32 bytes aleatorios.');
if (production && !origin.startsWith('https://')) throw new Error('APP_ORIGIN debe usar HTTPS en producción.');
const cookieName = production ? '__Host-vulkan.sid' : 'vulkan.sid';
const cookieOptions = { httpOnly: true, secure: production, sameSite: 'lax', path: '/' };
app.disable('x-powered-by');
// Vercel es el único proxy admitido. El servidor local escucha solo en loopback.
if (process.env.VERCEL) app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' });
  if (production) res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
});
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api', async (req, res, next) => {
  const narrative=/^\/game\/campaigns\/[a-f0-9-]{36}\/(?:narrative|tactical)(?:\/|$)/i.test(req.path);
  await limit(`${narrative?'narrative':'api'}:${req.ip}`,narrative?1200:180,60,secret);
  next();
});
app.use('/api', express.json({ limit: '192kb', strict: true }));
app.use('/api', session({
  name: cookieName,
  secret,
  store: new PgStore({ pool, schemaName: 'vulkan_auth', tableName: 'sessions',
    createTableIfMissing: false, disableTouch: true, pruneSessionInterval: false,
    errorLog: () => console.error('No se pudo persistir la sesión.') }),
  resave: false,
  saveUninitialized: false,
  rolling: false,
  cookie: { ...cookieOptions, maxAge: IDLE_MS },
}));

passport.use(new LocalStrategy(async (name, pass, done) => {
  try {
    const normalized = username(name);
    const { rows } = await pool.query('SELECT * FROM vulkan_auth.users WHERE username_key = lower($1)', [normalized]);
    const user = rows[0];
    const valid = await verifyPassword(pass, user?.password_hash);
    done(null, valid && user.active ? user : false);
  } catch (error) { done(error); }
}));
passport.serializeUser((user, done) => done(null, { id: user.id, version: user.auth_version }));
passport.deserializeUser(async (identity, done) => {
  try {
    const { rows } = await pool.query(`SELECT id, username, role, auth_version, profile_portrait FROM vulkan_auth.users
      WHERE id = $1 AND auth_version = $2 AND active`, [identity.id, identity.version]);
    done(null, rows[0] || false);
  } catch (error) { done(error); }
});
app.use('/api', passport.initialize(), passport.session());
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const portraitUpload=req.method==='POST' && (req.path==='/game/portraits/upload' || /^\/game\/campaign-images\/[a-f0-9-]{36}\/upload$/i.test(req.path)) && req.is('image/webp');
  if (req.get('origin') !== origin || (!req.is('application/json') && !portraitUpload) || !equal(req.get('x-csrf-token'), req.session.csrf)) {
    throw new HttpError(403, 'La solicitud no es válida. Actualiza la página e inténtalo de nuevo.');
  }
  if (!portraitUpload && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))) throw new HttpError(400, 'Solicitud no válida.');
  next();
});

function save(req) { return new Promise((resolve, reject) => req.session.save(error => error ? reject(error) : resolve())); }
async function endSession(req, res) {
  await pool.query('DELETE FROM vulkan_auth.access_sessions WHERE sid_hash = $1', [digest(req.sessionID)]);
  await new Promise((resolve, reject) => req.session.destroy(error => error ? reject(error) : resolve()));
  res.clearCookie(cookieName, cookieOptions);
}
async function access(req) {
  if (!req.user) return null;
  const { rows } = await pool.query(`SELECT last_activity, clock_timestamp() AS server_now
    FROM vulkan_auth.access_sessions WHERE sid_hash = $1 AND user_id = $2 AND auth_version = $3
    AND last_activity > clock_timestamp() - interval '2 hours'`,
  [digest(req.sessionID), req.user.id, req.user.auth_version]);
  return rows[0] || null;
}
function state(req, row) {
  return { user: publicUser(req.user), csrf: req.session.csrf,
    expiresAt: new Date(row.last_activity.getTime() + IDLE_MS).toISOString(),
    serverNow: row.server_now.toISOString(), warningMs: WARNING_MS };
}
async function requireUser(req, res, next) {
  req.access = await access(req);
  if (!req.access) {
    await endSession(req, res);
    throw new HttpError(401, 'Tu sesión terminó. Vuelve a entrar.');
  }
  req.user.sessionHash = digest(req.sessionID);
  next();
}
function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') throw new HttpError(403, 'Solo el administrador puede realizar esta acción.');
  next();
}
async function authLimit(req, res, next) {
  await limit(`auth-ip:${req.ip}`, 40, 900, secret);
  await limit('auth-global', 8, 10, secret);
  if (req.path !== '/api/auth/recover' && typeof req.body?.username === 'string') await limit(`auth-user:${usernameKey(req.body.username)}`, 10, 900, secret);
  next();
}

app.get('/api/auth/session', async (req, res) => {
  const row = await access(req);
  if (row) return res.json(state(req, row));
  if (req.session.passport?.user) {
    await endSession(req, res);
    return res.status(401).json({ error: 'Tu sesión terminó. Vuelve a entrar.' });
  }
  req.session.csrf ||= token();
  await save(req);
  res.json({ user: null, csrf: req.session.csrf });
});

app.post('/api/auth/login', authLimit, (req, res, next) => {
  passport.authenticate('local', (error, user) => {
    if (error) return next(error);
    if (!user) return next(new HttpError(401, 'Usuario o contraseña incorrectos.'));
    const oldHash = digest(req.sessionID);
    // Passport 0.7 regenera la sesión al iniciar, evitando fijación del ID.
    req.logIn(user, async loginError => {
      if (loginError) return next(loginError);
      try {
        req.session.csrf = token();
        const { rows } = await pool.query(`INSERT INTO vulkan_auth.access_sessions (sid_hash, user_id, auth_version)
          VALUES ($1, $2, $3) RETURNING last_activity, clock_timestamp() AS server_now`, [digest(req.sessionID), user.id, user.auth_version]);
        await pool.query('DELETE FROM vulkan_auth.access_sessions WHERE sid_hash = $1', [oldHash]);
        await save(req);
        res.json(state(req, rows[0]));
      } catch (failure) {
        try { await endSession(req, res); } catch { /* El control de versión sigue cerrando accesos inválidos. */ }
        next(failure);
      }
    });
  })(req, res, next);
});

app.post('/api/auth/username-availability',async(req,res)=>{
  require('./game-rules').exact(req.body,['username','token']);
  await limit(`username-availability-ip:${req.ip}`,60,60,secret);
  await limit(`username-availability-session:${digest(req.sessionID)}`,40,60,secret);
  let exceptId=null;
  if(req.body.token!==undefined){
    const link=await pool.query("SELECT 1 FROM vulkan_auth.links WHERE token_hash=$1 AND kind='register' AND used_at IS NULL AND revoked_at IS NULL AND expires_at>clock_timestamp()",[tokenDigest(req.body.token)]);
    if(!link.rowCount)throw new HttpError(400,'El enlace de registro no está disponible. Pide uno nuevo.');
  }else{
    if(!await access(req))throw new HttpError(401,'Entra en tu cuenta o utiliza un enlace de registro válido.');
    exceptId=req.user.id;
  }
  res.json(await require('./account-availability').usernameAvailability(pool,req.body.username,exceptId));
});

app.post('/api/auth/register', authLimit, async (req, res) => {
  await consumeLink('register', req.body.token, req.body.username, req.body.password);
  res.status(201).json({ message: 'Cuenta creada. Ya puedes entrar con tu usuario y contraseña.' });
});
app.post('/api/auth/recover', authLimit, async (req, res) => {
  await consumeLink('recover', req.body.token, null, req.body.password);
  res.json({ message: 'Contraseña actualizada. Entra de nuevo en tus dispositivos.' });
});
app.post('/api/auth/logout', async (req, res) => {
  await endSession(req, res);
  res.json({ message: 'Has salido de Vulkan.' });
});
app.post('/api/auth/activity', requireUser, async (req, res) => {
  // El WHERE impide revivir una sesión vencida aunque dos peticiones compitan.
  const { rows } = await pool.query(`UPDATE vulkan_auth.access_sessions AS s SET last_activity = clock_timestamp()
    FROM vulkan_auth.users AS u WHERE s.sid_hash = $1 AND s.user_id = u.id AND u.active
    AND s.auth_version = u.auth_version AND s.last_activity > clock_timestamp() - interval '2 hours'
    RETURNING s.last_activity, clock_timestamp() AS server_now`, [digest(req.sessionID)]);
  if (!rows[0]) { await endSession(req, res); throw new HttpError(401, 'Tu sesión terminó. Vuelve a entrar.'); }
  req.session.activity = token();
  req.session.cookie.maxAge = IDLE_MS;
  await save(req);
  res.json(state(req, rows[0]));
});
app.get('/api/admin/overview', requireUser, requireAdmin, async (req, res) => {
  const users = await pool.query('SELECT id, username, role FROM vulkan_auth.users WHERE active ORDER BY username');
  const links = await pool.query(`SELECT id, kind, label, expires_at, used_at, revoked_at,
    (expires_at <= clock_timestamp()) AS expired FROM vulkan_auth.links ORDER BY created_at DESC LIMIT 100`);
  res.json({ users: users.rows, links: links.rows });
});
app.post('/api/admin/links', requireUser, requireAdmin, async (req, res) => {
  await limit(`admin:${req.user.id}`, 30, 3600, secret);
  const link = await createLink(req.user, req.body);
  const url = `${origin}/#${link.kind}=${link.token}`;
  res.status(201).json({ id: link.id, expiresAt: link.expires_at, url });
});
app.post('/api/admin/links/:id/cancel', requireUser, requireAdmin, async (req, res) => {
  await cancelLink(req.user, req.params.id);
  res.json({ message: 'Enlace cancelado.' });
});
app.use('/api/game/profile',requireUser,async(req,res,next)=>{if(req.method==='POST')await limit(`profile:${req.user.id}`,10,900,secret);next();});
app.use('/api/game', requireUser, require('./game').router);
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no disponible.' }));
app.use(express.static(path.join(__dirname, '../dist'), { dotfiles: 'deny' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Solicitud demasiado grande.' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Solicitud no válida.' });
  console.error('Fallo de operación Vulkan.', { code: error.code || 'INTERNAL' });
  res.status(503).json({ error: 'No se pudo completar la operación. Inténtalo de nuevo en unos momentos.' });
});

module.exports = app;
