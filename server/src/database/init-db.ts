import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { Client, Pool } from 'pg';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function initDatabase() {
  const host = process.env.DB_HOST || 'localhost';
  const port = parseInt(process.env.DB_PORT || '5432', 10);
  const user = process.env.DB_USER || 'postgres';
  const password = process.env.DB_PASSWORD || '';
  const targetDb = process.env.DB_NAME || 'workforce_db';

  console.log(`[DB Init] Step 1: Connecting to administrative database 'postgres' to verify '${targetDb}'...`);

  // Step 1: Connect to default postgres DB to check/create target database
  const adminClient = new Client({
    host,
    port,
    user,
    password,
    database: 'postgres',
    connectionTimeoutMillis: 5000,
  });

  try {
    await adminClient.connect();
    const checkRes = await adminClient.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [targetDb]
    );

    if (checkRes.rowCount === 0) {
      console.log(`[DB Init] Creating database '${targetDb}'...`);
      // Database names cannot be parameterized in CREATE DATABASE
      await adminClient.query(`CREATE DATABASE "${targetDb}"`);
      console.log(`[DB Init] Database '${targetDb}' created successfully.`);
    } else {
      console.log(`[DB Init] Database '${targetDb}' already exists.`);
    }
    await adminClient.end();
  } catch (err: any) {
    console.error(`[DB Init] Admin connection error: ${err.message}`);
    await adminClient.end().catch(() => {});
    throw err;
  }

  // Step 2: Connect to target database and execute schema.sql
  console.log(`[DB Init] Step 2: Connecting to target database '${targetDb}' to apply schema...`);
  const appPool = new Pool({
    host,
    port,
    user,
    password,
    database: targetDb,
  });

  try {
    const schemaPath = path.resolve(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    console.log('[DB Init] Applying schema and creating 20 core tables...');
    await appPool.query(schemaSql);
    console.log('[DB Init] Schema successfully applied!');

    // Verification check
    const tablesRes = await appPool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);

    console.log(`[DB Init] Tables verified (${tablesRes.rowCount} found):`);
    tablesRes.rows.forEach(r => console.log(`  - ${r.table_name}`));

    await appPool.end();
    console.log('[DB Init] Database initialization complete!');
  } catch (err: any) {
    console.error(`[DB Init] Schema execution error: ${err.message}`);
    await appPool.end().catch(() => {});
    throw err;
  }
}

initDatabase().catch(() => {
  process.exit(1);
});
