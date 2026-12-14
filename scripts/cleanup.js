const { pool, transaction } = require('../server/db');

transaction(async client => {
  await client.query('DELETE FROM vulkan_auth.sessions WHERE expire < now()');
  await client.query("DELETE FROM vulkan_auth.access_sessions WHERE last_activity <= now() - interval '2 hours'");
  await client.query('DELETE FROM vulkan_auth.rate_limits WHERE expires_at < now()');
  await client.query("DELETE FROM vulkan_auth.links WHERE expires_at < now() - interval '30 days'");
}).then(() => console.log('Registros temporales vencidos retirados; cuentas conservadas.'))
  .catch(() => { console.error('No se pudo completar la limpieza.'); process.exitCode = 1; })
  .finally(() => pool.end());
