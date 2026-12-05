import { Pool } from "pg";
import dotenv from "dotenv";
dotenv.config();

const connectionString =
  process.env.DATABASE_URL ||
  "postgresql://postgres:postgres@localhost:5432/verification_db";

export const pool = new Pool({
  connectionString,
  max: 15,
  idleTimeoutMillis: 30000,
});
