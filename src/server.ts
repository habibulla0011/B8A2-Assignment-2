import app from "./app";
import { pool } from "./config/db";
import { env } from "./config/env";
import { initDb } from "./config/initDb";

async function start(): Promise<void> {
  try {
    await pool.query("SELECT 1");
    await initDb();

    app.listen(env.port, () => {
      console.log(`EventHive API is running on port ${env.port}`);
    });
  } catch (error) {
    console.error("Failed to start server", error);
    process.exit(1);
  }
}

void start();
