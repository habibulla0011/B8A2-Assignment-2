import { Pool } from "pg";
import { env } from "./env";

const needsSsl =
  /sslmode=require/i.test(env.databaseUrl) ||
  /neon\.tech|supabase\.co|aivencloud\.com/i.test(env.databaseUrl);

export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: needsSsl ? { rejectUnauthorized: true } : undefined,
});
