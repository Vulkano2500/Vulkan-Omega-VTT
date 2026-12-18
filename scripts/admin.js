const readline = require('node:readline/promises');
const { Writable } = require('node:stream');
const { pool, transaction } = require('../server/db');
const { username, hashPassword } = require('../server/security');
const { changePassword } = require('../server/accounts');

async function main() {
  const mode = process.argv[2];
  if (!['create', 'recover'].includes(mode) || !process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Usa admin:create o admin:recover en una terminal interactiva privada.');
  }
  let muted = false;
  const output = new Writable({ write(chunk, encoding, callback) {
    if (!muted) process.stdout.write(chunk, encoding);
    callback();
  } });
  const prompt = readline.createInterface({ input: process.stdin, output, terminal: true });
  async function hidden(label) {
    const answer = prompt.question(label);
    muted = true;
    try { return await answer; }
    finally { muted = false; process.stdout.write('\n'); }
  }
  try {
    console.log(mode === 'create' ? 'Crear el único administrador de Vulkan.' : 'Recuperar al administrador existente. Se cerrarán sus sesiones y se cancelarán los enlaces que emitió.');
    const name = username(await prompt.question('Usuario: '));
    const pass = await hidden('Nueva contraseña (no se mostrará): ');
    if (pass !== await hidden('Repite la contraseña: ')) throw new Error('Las contraseñas no coinciden.');
    const confirmation = await prompt.question(`Escribe ${mode === 'create' ? 'CREAR' : 'RECUPERAR'} para confirmar: `);
    if (confirmation !== (mode === 'create' ? 'CREAR' : 'RECUPERAR')) throw new Error('Operación cancelada.');
    const hash = await hashPassword(pass);
    await transaction(async client => {
      await client.query('SELECT pg_advisory_xact_lock(81641)');
      const existing = await client.query("SELECT id, username FROM vulkan_auth.users WHERE role = 'admin' FOR UPDATE");
      if (mode === 'create') {
        if (existing.rowCount) throw new Error('Ya existe un administrador. No se creará otro.');
        await client.query("INSERT INTO vulkan_auth.users (username, password_hash, role) VALUES ($1, $2, 'admin')", [name, hash]);
      } else {
        const admin = existing.rows[0];
        if (!admin || admin.username.toLowerCase() !== name.toLowerCase()) throw new Error('No coincide con el administrador existente.');
        await changePassword(client, admin.id, hash);
        await client.query(`UPDATE vulkan_auth.links SET revoked_at = clock_timestamp()
          WHERE created_by = $1 AND used_at IS NULL AND revoked_at IS NULL`, [admin.id]);
      }
    });
    console.log('Operación guardada. Ya puedes iniciar sesión.');
  } finally { prompt.close(); }
}
main().catch(error => {
  console.error(error.code ? 'No se pudo guardar. Comprueba conexión, permisos y nombre de usuario.' : error.message);
  process.exitCode = 1;
}).finally(() => pool.end());
