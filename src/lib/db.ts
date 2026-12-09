import "server-only";
import { promises as fs } from "fs";
import path from "path";
import type { Data } from "./types";

/**
 * Simple file storage for the pilot: everything lives in data/db.json.
 * On first run it is copied from data/seed.json (the sample events).
 *
 * All reads and writes go through getData() and mutate(), so moving to a real
 * database (PostgreSQL with Prisma or Drizzle) only means rewriting this file
 * and the queries in lib/queries.ts.
 *
 * Note: this needs a server with a writable disk (a VPS or `next start`).
 * Serverless hosts like Vercel have a read-only disk; use a database there.
 */

const DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DIR, "db.json");
const SEED_FILE = path.join(DIR, "seed.json");

type Store = { data: Data | null; queue: Promise<unknown> };
const g = globalThis as unknown as { __melaStore?: Store };
const store: Store = (g.__melaStore ??= { data: null, queue: Promise.resolve() });

async function load(): Promise<Data> {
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

export async function getData(): Promise<Data> {
  return load();
}

/** Run a change and save it. Changes run one at a time so none are lost. */
export function mutate<T>(fn: (d: Data) => T | Promise<T>): Promise<T> {
  const run = store.queue.then(async () => {
    const d = await load();
    const out = await fn(d);
    const tmp = DB_FILE + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(d));
    await fs.rename(tmp, DB_FILE);
    return out;
  });
  store.queue = run.catch(() => undefined);
  return run;
}
