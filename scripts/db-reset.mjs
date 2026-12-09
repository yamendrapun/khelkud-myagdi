// Restores the sample data (data/seed.json) in the Postgres database and clears pending login codes.
// Usage: npm run db:reset   (reads DATABASE_URL from the environment or .env.local)
// For the JSON-file mode, use `npm run reset-data` instead.
import { readFileSync } from "node:fs";
import pg from "pg";

try {
  process.loadEnvFile(".env.local");
} catch {
  // no .env.local: rely on the environment
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. For the JSON file, run `npm run reset-data` instead.");
  process.exit(1);
}

const seed = readFileSync(new URL("../data/seed.json", import.meta.url), "utf8");
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query("BEGIN");
  await client.query(
    `INSERT INTO app_data (id, doc) VALUES (1, $1)
     ON CONFLICT (id) DO UPDATE SET doc = EXCLUDED.doc, updated_at = now()`,
    [seed],
  );
  await client.query("DELETE FROM otp_codes");
  await client.query("COMMIT");
  console.log("Sample data restored.");
} catch (err) {
  await client.query("ROLLBACK").catch(() => {});
  if (err.code === "42P01") {
    console.error("The tables don't exist yet. Start the app once (it creates them), then run this again.");
  } else {
    console.error(err.message);
  }
  process.exitCode = 1;
} finally {
  await client.end();
}
