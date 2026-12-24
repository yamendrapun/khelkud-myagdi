import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requestHeaders, testEnv } from "../../test/next-mocks";

vi.mock("next/headers", async () => (await import("../../test/next-mocks")).headersMock());
vi.mock("next/navigation", async () => (await import("../../test/next-mocks")).navigationMock());

import { checkOtp, createOtp } from "./auth";

const T0 = new Date("2026-12-24T06:00:00Z").getTime();
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
const codeFor = async (phone: string) => {
  const r = await createOtp(phone);
  if (!("code" in r)) throw new Error(JSON.stringify(r));
  return r.code;
};
const wrong = (code: string) => (code === "000000" ? "111111" : "000000");
let n = 0;
let phone = "";

beforeEach(() => {
  testEnv();
  vi.useFakeTimers({ now: T0 });
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  phone = `98111111${String(++n).padStart(2, "0")}`; // limits are per number, so each test gets its own
  requestHeaders.set("x-real-ip", `10.0.0.${n}`);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("one-time codes", () => {
  it("work once", async () => {
    const code = await codeFor(phone);
    expect(await checkOtp(phone, code)).toBe(true);
    expect(await checkOtp(phone, code)).toBe(false);
  });

  it("expire after 5 minutes", async () => {
    const code = await codeFor(phone);
    later(5 * 60e3 + 1);
    expect(await checkOtp(phone, code)).toBe(false);
  });

  it("stop working after 5 wrong tries", async () => {
    const code = await codeFor(phone);
    for (let i = 0; i < 5; i++) expect(await checkOtp(phone, wrong(code))).toBe(false);
    expect(await checkOtp(phone, code)).toBe(false);
  });
});

describe("limits on new codes", () => {
  it("make people wait 30 seconds, without counting early requests", async () => {
    await codeFor(phone);
    for (let i = 0; i < 20; i++) expect(await createOtp(phone)).toEqual({ wait: 30 });
    later(30e3);
    expect(await createOtp(phone)).toHaveProperty("code");
  });

  it("allow 5 an hour for one number", async () => {
    for (let i = 0; i < 5; i++, later(31e3)) await codeFor(phone);
    expect(await createOtp(phone)).toEqual({ limited: true });
    later(3600e3);
    expect(await createOtp(phone)).toHaveProperty("code");
  });

  it("allow 15 a day for one number", async () => {
    for (let i = 0; i < 15; i++, later(20 * 60e3)) await codeFor(phone);
    later(3600e3);
    expect(await createOtp(phone)).toEqual({ limited: true });
  });

  it("allow 30 an hour from one IP address, whatever the number", async () => {
    for (let i = 0; i < 30; i++) await codeFor(`97000000${String(i).padStart(2, "0")}`);
    expect(await createOtp(phone)).toEqual({ limited: true });
    requestHeaders.set("x-real-ip", "10.9.9.9");
    expect(await createOtp(phone)).toHaveProperty("code");
  });

  it("don't apply in demo mode, where the sample accounts are shared", async () => {
    vi.stubEnv("DEMO_OTP", "true");
    for (let i = 0; i < 20; i++, later(31e3)) await codeFor(phone);
  });
});

it("never writes a code to the log in production", async () => {
  vi.stubEnv("NODE_ENV", "production");
  const code = await codeFor(phone);
  const logged = JSON.stringify([...vi.mocked(console.log).mock.calls, ...vi.mocked(console.error).mock.calls]);
  expect(logged).toContain("No SMS gateway");
  expect(logged).not.toContain(code);
});
