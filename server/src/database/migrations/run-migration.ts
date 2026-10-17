import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { pool } from '../../config/db';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

async function runMigration() {
  const dir = __dirname;
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();

  for (const file of files) {
    console.log(`[Migration] Applying ${file}...`);
    const filePath = path.resolve(dir, file);
    const sql = fs.readFileSync(filePath, 'utf8');
    try {
      await pool.query(sql);
      console.log(`[Migration] ${file} successfully applied!`);
    } catch (err: any) {
      console.error(`[Migration] Error applying ${file}:`, err.message);
      await pool.end().catch(() => {});
      process.exit(1);
    }
  }

  // Verify telephone_calls columns
  const colsRes = await pool.query(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'telephone_calls';`
  );
  console.log(`[Migration] telephone_calls columns: ${colsRes.rows.map(r => r.column_name).join(', ')}`);

  await pool.end();
  process.exit(0);
}

runMigration();
