import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { cache } from "react";
import { tx, usePostgres, ready, pool } from "./pg";
import type { Data } from "./types";

/**
 * All data is one JSON document (`Data`). Every read goes through getData() and
 * every write through mutate(), so the rest of the app doesn't know where it is kept.
 *
 * Two backends, chosen by the environment:
 * - Postgres, when DATABASE_URL is set (Docker Compose, Vercel + Neon). The document
 *   is one jsonb row; mutate() locks that row for the length of the change, so
 *   concurrent writers queue up instead of overwriting each other. Works on
 *   serverless hosts, where many short-lived instances share the database.
 * - A JSON file (data/db.json), otherwise. Kept in memory and saved atomically
 *   (write a temp file, then rename). Needs one long-running server with a
 *   writable disk, e.g. `npm run dev` or `next start` on a VPS.
 *
 * Both start from data/seed.json.
 */

export async function getData(): Promise<Data> {
  return usePostgres() ? pgGet() : fileLoad();
}

/** Run a change and save it. Changes run one at a time so none are lost. */
export function mutate<T>(fn: (d: Data) => T | Promise<T>): Promise<T> {
  return usePostgres() ? pgMutate(fn) : fileMutate(fn);
}

/* ---------------- Postgres ---------------- */

// Memoised per server render, so a page and its layout share one query.
const pgGet = cache(async (): Promise<Data> => {
  await ready();
  const { rows } = await pool().query<{ doc: Data }>("SELECT doc FROM app_data WHERE id = 1");
  if (rows[0]) return rows[0].doc;
  await ready(true); // the row was deleted while the server was running: re-seed
  return (await pool().query<{ doc: Data }>("SELECT doc FROM app_data WHERE id = 1")).rows[0].doc;
});

function pgMutate<T>(fn: (d: Data) => T | Promise<T>): Promise<T> {
  return tx(async (c) => {
    const { rows } = await c.query<{ doc: Data }>("SELECT doc FROM app_data WHERE id = 1 FOR UPDATE");
    if (!rows[0]) throw new Error("app_data is empty; reload the page to re-seed it");
    const d = rows[0].doc;
    const out = await fn(d);
    await c.query("UPDATE app_data SET doc = $1, updated_at = now() WHERE id = 1", [JSON.stringify(d)]);
    return out;
  });
}

/* ---------------- JSON file ---------------- */

const DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DIR, "db.json");
const SEED_FILE = path.join(DIR, "seed.json");

type Store = { data: Data | null; queue: Promise<unknown> };
const g = globalThis as unknown as { __melaStore?: Store };
const store: Store = (g.__melaStore ??= { data: null, queue: Promise.resolve() });

async function fileLoad(): Promise<Data> {
  if (store.data) return store.data;
  let raw: string;
  try {
    raw = await fs.readFile(DB_FILE, "utf8");
  } catch {
    raw = await fs.readFile(SEED_FILE, "utf8");
    await fs.writeFile(DB_FILE, raw);
  }
  store.data = JSON.parse(raw) as Data;
  return store.data;
}

function fileMutate<T>(fn: (d: Data) => T | Promise<T>): Promise<T> {
  const run = store.queue.then(async () => {
    // Change a copy, so a failed change or save leaves the data in memory as it was.
    const d = structuredClone(await fileLoad());
    const out = await fn(d);
    const tmp = DB_FILE + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(d));
    await fs.rename(tmp, DB_FILE);
    store.data = d;
    return out;
  });
  store.queue = run.catch(() => undefined);
  return run;
}
