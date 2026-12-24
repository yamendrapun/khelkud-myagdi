import "server-only";
import { Pool, type PoolClient } from "pg";

/**
 * Postgres connection, used when DATABASE_URL is set (Docker Compose, Vercel + Neon).
 * Without it the app falls back to the JSON file in data/ (see db.ts).
 *
 * The pool is kept on globalThis so dev-server reloads and warm serverless
 * invocations reuse it instead of opening new connections.
 */
export const usePostgres = () => !!process.env.DATABASE_URL;

const g = globalThis as unknown as { __melaPool?: Pool; __melaSchema?: Promise<void> };

export function pool(): Pool {
  return (g.__melaPool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    // Serverless functions each hold their own pool, so keep it small.
    max: Number(process.env.PG_POOL_MAX) || 5,
    idleTimeoutMillis: 10_000,
  }));
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS app_data (
    id         smallint PRIMARY KEY CHECK (id = 1),
    doc        jsonb       NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS otp_codes (
    phone      text PRIMARY KEY,
    code_hash  text        NOT NULL,
    expires_at timestamptz NOT NULL,
    sent_at    timestamptz NOT NULL,
    tries      smallint    NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS rate_limits (
    key        text PRIMARY KEY,
    count      integer     NOT NULL,
    reset_at   timestamptz NOT NULL
  );
`;

/**
 * Creates the tables and loads the sample data the first time, once per process.
 * An advisory lock stops two cold starts from doing it at the same moment.
 */
export function ready(again = false): Promise<void> {
  if (again) g.__melaSchema = undefined;
  return (g.__melaSchema ??= (async () => {
    const c = await pool().connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT pg_advisory_xact_lock(724001)");
      await c.query(SCHEMA);
      const { rowCount } = await c.query("SELECT 1 FROM app_data WHERE id = 1");
      if (!rowCount) {
        const seed = (await import("../../data/seed.json")).default;
        await c.query("INSERT INTO app_data (id, doc) VALUES (1, $1)", [JSON.stringify(seed)]);
      }
      await c.query("COMMIT");
    } catch (err) {
      await c.query("ROLLBACK").catch(() => undefined);
      throw err;
    } finally {
      c.release();
    }
  })().catch((err) => {
    g.__melaSchema = undefined; // try again on the next request
    throw err;
  }));
}

/** Run fn inside a transaction; rolls back if it throws. */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  await ready();
  const c = await pool().connect();
  try {
    await c.query("BEGIN");
    const out = await fn(c);
    await c.query("COMMIT");
    return out;
  } catch (err) {
    await c.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    c.release();
  }
}
