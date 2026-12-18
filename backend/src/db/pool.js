import mysql from 'mysql2/promise';

// A pool reuses connections instead of opening a new one per request.
// It is created lazily so dotenv has already loaded the env vars.
let pool;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 10,
      // Return DECIMAL columns as numbers, not strings
      decimalNumbers: true,
    });
  }
  return pool;
}
