import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { makeData } from "../../../../test/factories";
import { testEnv } from "../../../../test/next-mocks";
import { useTempDb } from "../../../../test/temp-db";

let POST: typeof import("./route").POST;
let db: typeof import("@/lib/db");
let tmp: ReturnType<typeof useTempDb>;
beforeAll(async () => {
  testEnv();
  tmp = useTempDb(makeData());
  db = await import("@/lib/db");
  ({ POST } = await import("./route"));
});
afterAll(() => {
  tmp.cleanup();
  vi.unstubAllEnvs();
});

const send = async (body: string, ip = "10.0.0.1", ua = "Mozilla/5.0") =>
  (await POST(new Request("http://x/api/track", { method: "POST", body, headers: { "user-agent": ua, "x-real-ip": ip } }))).status;
const views = async () => (await db.getData()).events[0].views;

it.each(["null", "5", "not json", "{}", '{"kind":"event","id":"1"}', '{"kind":"toString","id":1}'])("answers 400 to %s", async (body) => {
  expect(await send(body)).toBe(400);
});

it("counts each visitor once, and skips bots and unknown events", async () => {
  const view = '{"kind":"event","id":1}';
  await send(view);
  await send(view); // the same visitor again
  await send(view, "10.0.0.2");
  await send(view, "10.0.0.3", "Googlebot");
  expect(await send('{"kind":"event","id":999}')).toBe(200);
  expect(await views()).toBe(2);
});

it("counts ad views and clicks separately", async () => {
  await send('{"kind":"adView","id":1}');
  await send('{"kind":"adClick","id":1}');
  expect((await db.getData()).ads[0]).toMatchObject({ views: 1, clicks: 1 });
});
