const mysql = require('mysql2/promise');
const config = require('./env');

const poolConfig = {
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: config.isVercel ? 5 : 10,
  dateStrings: true,
};

if (config.db.ssl) {
  poolConfig.ssl = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: config.db.sslRejectUnauthorized,
  };
}

const pool = mysql.createPool(poolConfig);

/**
 * Execute an async callback inside a MySQL transaction.
 * Automatically commits on success and rolls back on error.
 */
async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  pool,
  withTransaction,
};
