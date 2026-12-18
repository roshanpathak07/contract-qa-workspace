import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(__dirname, '..', 'src', 'db', 'schema.sql');

const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;

async function main() {
  if (!DB_USER || !DB_NAME) {
    throw new Error('DB_USER and DB_NAME must be set in backend/.env');
  }

  // Connect WITHOUT a database first, so we can create it
  const connection = await mysql.createConnection({
    host: DB_HOST || 'localhost',
    port: Number(DB_PORT) || 3306,
    user: DB_USER,
    password: DB_PASSWORD,
    multipleStatements: true,
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await connection.query(`USE \`${DB_NAME}\``);

    const schema = fs.readFileSync(schemaPath, 'utf8');
    await connection.query(schema);

    const [tables] = await connection.query('SHOW TABLES');
    console.log(`Database "${DB_NAME}" is ready. Tables:`);
    tables.forEach((row) => console.log(' -', Object.values(row)[0]));
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error('Database setup failed:', err.message);
  process.exit(1);
});
