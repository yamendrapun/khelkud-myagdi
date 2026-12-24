import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Data } from "@/lib/types";

/**
 * Point the JSON-file database at a new temporary folder, so tests never touch data/db.json.
 * Call it before importing lib/db (or anything that uses it), because db.ts reads the folder on import.
 */
export function useTempDb(data: Data) {
  const before = process.cwd();
  const dir = mkdtempSync(path.join(tmpdir(), "mela-test-"));
  mkdirSync(path.join(dir, "data"));
  writeFileSync(path.join(dir, "data", "seed.json"), JSON.stringify(data));
  process.chdir(dir);
  return {
    file: path.join(process.cwd(), "data", "db.json"),
    cleanup: () => {
      process.chdir(before);
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
