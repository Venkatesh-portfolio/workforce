import dotenv from 'dotenv';
import path from 'path';
import { Pool } from 'pg';

// Load .env explicitly from server root
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function testConnection() {
  const host = process.env.DB_HOST || 'localhost';
  const port = parseInt(process.env.DB_PORT || '5432', 10);
  const user = process.env.DB_USER || 'postgres';
  const password = process.env.DB_PASSWORD || '';
  // Test connection to standard 'postgres' administrative database first
  const database = 'postgres';

  console.log(`[DB Check] Connecting to PostgreSQL at ${host}:${port} as user '${user}' (DB: ${database})...`);

  const pool = new Pool({
    host,
    port,
    user,
    password,
    database,
    connectionTimeoutMillis: 5000,
  });

  try {
    const client = await pool.connect();
    const res = await client.query('SELECT version(), current_database(), current_user;');
    console.log('[DB Check] Connection SUCCESSFUL!');
    console.log(`[DB Check] Server Version: ${res.rows[0].version.split(',')[0]}`);
    console.log(`[DB Check] Connected Database: ${res.rows[0].current_database}`);
    console.log(`[DB Check] Connected User: ${res.rows[0].current_user}`);

    // Check if workforce_db exists
    const dbCheck = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [process.env.DB_NAME || 'workforce_db']
    );

    if (dbCheck.rowCount && dbCheck.rowCount > 0) {
      console.log(`[DB Check] Target database '${process.env.DB_NAME || 'workforce_db'}' already exists.`);
    } else {
      console.log(`[DB Check] Target database '${process.env.DB_NAME || 'workforce_db'}' does not exist yet. It will be created during initialization.`);
    }

    client.release();
    await pool.end();
    process.exit(0);
  } catch (err: any) {
    console.error('[DB Check] Connection FAILED.');
    console.error(`[DB Check] Error Code: ${err.code || 'UNKNOWN'}`);
    console.error(`[DB Check] Message: ${err.message}`);
    console.error('[DB Check] Note: Update DB_PASSWORD in workforce/server/.env if your PostgreSQL password differs.');
    await pool.end();
    process.exit(1);
  }
}

testConnection();
