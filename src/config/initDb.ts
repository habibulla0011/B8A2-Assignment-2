import { pool } from "./db";
import { schemaSql } from "./schema";

export async function initDb(): Promise<void> {
  await pool.query(schemaSql);
}

async function run(): Promise<void> {
  try {
    await initDb();
    console.log("Database tables are ready");
  } catch (error) {
    console.error("Failed to initialize database", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  void run();
}
