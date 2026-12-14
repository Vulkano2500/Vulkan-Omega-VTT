const { Pool } = require('pg');

const url = new URL(process.env.DATABASE_URL);
// pg permite que parámetros SSL de la URL sustituyan el objeto ssl completo.
for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) {
  if (url.searchParams.has(key)) throw new Error(`Quita ${key} de DATABASE_URL; usa DATABASE_CA.`);
}
const pool = new Pool({
  connectionString: url.toString(),
  max: 1,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 10000,
  allowExitOnIdle: true,
  ssl: {
    rejectUnauthorized: true,
    ...(process.env.DATABASE_CA ? { ca: process.env.DATABASE_CA.replace(/\\n/g, '\n') } : {}),
  },
});
pool.on('error', () => console.error('Conexión PostgreSQL interrumpida.'));

async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { pool, transaction };
