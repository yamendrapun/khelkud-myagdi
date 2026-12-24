import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { makeData } from "../../test/factories";
import { testEnv } from "../../test/next-mocks";
import { useTempDb } from "../../test/temp-db";

let db: typeof import("./db");
let tmp: ReturnType<typeof useTempDb>;
beforeAll(async () => {
  testEnv();
  tmp = useTempDb(makeData());
  db = await import("./db");
});
afterAll(() => {
  tmp.cleanup();
  vi.unstubAllEnvs();
});

const views = async () => (await db.getData()).events[0].views;
const savedViews = () => JSON.parse(readFileSync(tmp.file, "utf8")).events[0].views;

it("saves changes to the file and keeps every one of several made at once", async () => {
  await Promise.all(Array.from({ length: 10 }, () => db.mutate((d) => void d.events[0].views++)));
  expect(await views()).toBe(10);
  expect(savedViews()).toBe(10);
});

it("changes nothing when the change throws part-way", async () => {
  const failed = db.mutate((d) => {
    d.events[0].views = 999;
    throw new Error("stop");
  });
  await expect(failed).rejects.toThrow("stop");
  expect(await views()).toBe(10);
});

it("keeps the old data in memory when the file can't be written, then recovers", async () => {
  mkdirSync(tmp.file + ".tmp"); // a folder where the temporary file should go makes the write fail
  await expect(db.mutate((d) => void (d.events[0].views = 999))).rejects.toThrow();
  expect(await views()).toBe(10);
  rmSync(tmp.file + ".tmp", { recursive: true });
  await db.mutate((d) => void d.events[0].views++);
  expect(savedViews()).toBe(11);
});
