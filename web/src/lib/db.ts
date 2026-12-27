import { Pool } from "pg";

const connectionString = process.env.VORNET_DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "VORNET_DATABASE_URL is not set. Copy .env.example to .env.local and fill it."
  );
}

export const pool = new Pool({
  connectionString,
  ssl: connectionString.includes("sslmode=require")
    ? { rejectUnauthorized: false }
    : undefined,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});