import "server-only";
import crypto from "crypto";
import { sessionSecret } from "./jwt";
import { pool, ready, usePostgres } from "./pg";

/**
 * Counts how often something happens in a fixed time window.
 * With DATABASE_URL set, counts live in the rate_limits table so every server instance shares them;
 * otherwise they are kept in process memory. Keys are hashed, so no phone numbers or IP addresses are stored.
 */
type Hit = { count: number; resetAt: number };
const g = globalThis as unknown as { __melaHits?: Map<string, Hit> };
const hits: Map<string, Hit> = (g.__melaHits ??= new Map());
const MAX_KEYS = 10_000;

const hashKey = (key: string) => crypto.createHmac("sha256", sessionSecret()).update(`rate:${key}`).digest("base64url");

/** Count one use of `key`. False once it has been used more than `max` times in the window. */
export async function allow(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const id = hashKey(key);

  if (usePostgres()) {
    await ready();
    const { rows } = await pool().query<{ count: number }>(
      `INSERT INTO rate_limits (key, count, reset_at) VALUES ($1, 1, now() + $2 * interval '1 second')
       ON CONFLICT (key) DO UPDATE SET
         count    = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.count + 1 END,
         reset_at = CASE WHEN rate_limits.reset_at <= now() THEN EXCLUDED.reset_at ELSE rate_limits.reset_at END
       RETURNING count`,
      [id, windowSeconds],
    );
    // Clear out old rows now and then, instead of running a scheduled job.
    if (Math.random() < 0.01) await pool().query("DELETE FROM rate_limits WHERE reset_at <= now()");
    return rows[0].count <= max;
  }

  const now = Date.now();
  if (hits.size >= MAX_KEYS) for (const [k, h] of hits) if (h.resetAt <= now) hits.delete(k);
  const cur = hits.get(id);
  if (!cur || cur.resetAt <= now) {
    hits.set(id, { count: 1, resetAt: now + windowSeconds * 1000 });
    return true;
  }
  cur.count++;
  return cur.count <= max;
}

/**
 * The visitor's IP address as reported by the host's proxy, or null when there is none.
 * A server reached without a proxy can be sent a made-up address, so never rely on this alone.
 */
export const clientIp = (h: Pick<Headers, "get">): string | null => h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0].trim() || null;
