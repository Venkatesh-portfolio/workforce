import dotenv from 'dotenv';
import path from 'path';
import { Pool, PoolClient, types } from 'pg';

// Return DATE columns as 'YYYY-MM-DD' strings (no timezone shifting, readable in UI and IVR speech)
types.setTypeParser(1082, (v: string) => v);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: false }
    : undefined,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});
export const query = (text: string, params?: any[]) => {
  return pool.query(text, params);
};

export async function withTransaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
