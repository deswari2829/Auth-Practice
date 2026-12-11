
import { Pool } from "pg";
import dotenv from "dotenv";

dotenv.config({
  path: process.env.NODE_ENV === "test" ? ".env.test" : ".env",
  override: process.env.NODE_ENV === "test",
});

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function testDatabaseConnection() {
  const result = await pool.query("SELECT NOW()");
  console.log("Database connected:", result.rows[0]);
}

export default pool;
