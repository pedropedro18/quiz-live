import pg from "pg";
import  "dotenv/config";

export const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

// As chaves ficam guardadas para sempre (só desaparecem se as apagares).
await db.query(`
  CREATE TABLE IF NOT EXISTS chaves (
    chave  TEXT PRIMARY KEY,
    nome   TEXT NOT NULL,
    criada TIMESTAMP DEFAULT now()
  )
    `);
    await db.query(`
  ALTER TABLE chaves ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'aluno'
  `);
   