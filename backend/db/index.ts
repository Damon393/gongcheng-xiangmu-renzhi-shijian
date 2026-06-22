import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { config } from 'dotenv';

config();

export const isDatabaseConfigured = Boolean(process.env.DATABASE_URL);

let dbInstance: ReturnType<typeof drizzle> | null = null;

if (process.env.DATABASE_URL) {
  const pool = mysql.createPool({
    uri: process.env.DATABASE_URL,
    connectionLimit: 10,
    idleTimeout: 20000,
    connectTimeout: 10000,
  });

  dbInstance = drizzle(pool);
} else {
  console.warn(
    'DATABASE_URL is not configured. Falling back to local JSON storage.'
  );
}

export const db = dbInstance;
