const fs = require('fs/promises');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../config/env');

async function main() {
  const schemaPath = path.resolve(__dirname, '../../../docs/schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf8');

  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    charset: 'utf8mb4',
    multipleStatements: true,
  });

  try {
    await conn.query(sql);
    console.log(`[db:init] Initialized database '${config.db.database}' from docs/schema.sql`);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('[db:init] Failed:', err.message);
  process.exit(1);
});
