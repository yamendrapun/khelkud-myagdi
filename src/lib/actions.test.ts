import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { makeBracket } from "./bracket";
import type { Session } from "./types";
import { makeData, T } from "../../test/factories";
import { form, jar, testEnv } from "../../test/next-mocks";
import { useTempDb } from "../../test/temp-db";

vi.mock("next/headers", async () => (await import("../../test/next-mocks")).headersMock());
vi.mock("next/navigation", async () => (await import("../../test/next-mocks")).navigationMock());
vi.mock("next/cache", async () => (await import("../../test/next-mocks")).cacheMock());

let actions: typeof import("./actions");
let auth: typeof import("./auth");
let db: typeof import("./db");
let tmp: ReturnType<typeof useTempDb>;

beforeAll(async () => {
  testEnv();
  tmp = useTempDb(makeData());
  db = await import("./db");
  auth = await import("./auth");
  actions = await import("./actions");
});
afterAll(() => {
  tmp.cleanup();
  vi.unstubAllEnvs();
});
beforeEach(async () => {
  jar.clear();
  await db.mutate((d) => void Object.assign(d, makeData(), { sessionVersions: {} }));
});

const admin: Session = { role: "admin", phone: "9800000000" };
const editor: Session = { role: "editor", phone: "9800000001" };
const orgA: Session = { role: "org", phone: "9800000002", orgId: "org-a" };
const event = async (id: number) => (await db.getData()).events.find((e) => e.id === id);
const valid = { titleNe: "नयाँ कप", cat: "football", place: "beni", start: "2027-01-10", end: "2027-01-12" };

describe("saveEvent", () => {
  it("needs a login", async () => {
    await expect(actions.saveEvent({}, form(valid))).rejects.toThrow("redirect:/login");
  });

  it("lets an organizer create an event, always as their own", async () => {
    await auth.setSession(orgA);
    await expect(actions.saveEvent({}, form({ ...valid, organizerId: "org-b" }))).rejects.toThrow("redirect:/dashboard/events?saved=3");
    expect(await event(3)).toMatchObject({ organizerId: "org-a", title: T("नयाँ कप"), start: "2027-01-10" });
  });

  it("doesn't let an organizer edit someone else's event", async () => {
    await auth.setSession(orgA);
    expect(await actions.saveEvent({}, form({ ...valid, id: "2" }))).toEqual({ error: "forbidden" });
    expect((await event(2))?.title).toEqual(T("Test Cup"));
  });

  it.each([
    ["an impossible date", { start: "2026-99-99", end: "" }, "tRequired"],
    ["an end before the start", { end: "2027-01-09" }, "tBadDate"],
    ["registration closing after the start", { regDeadline: "2027-01-11" }, "tBadRegDate"],
    ["a very long title", { titleNe: "क".repeat(301) }, "tTooLong"],
    ["a very long description", { desc: "क".repeat(5001) }, "tTooLong"],
  ])("refuses %s", async (_, over, error) => {
    await auth.setSession(admin);
    expect(await actions.saveEvent({}, form({ ...valid, ...over }))).toEqual({ error });
  });

  it("reports and logs a failed save, instead of calling it a permission problem", async () => {
    await auth.setSession(admin);
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { mkdirSync, rmSync } = await import("node:fs");
    mkdirSync(tmp.file + ".tmp"); // makes the write fail
    try {
      expect(await actions.saveEvent({}, form({ ...valid, organizerId: "org-a" }))).toEqual({ error: "tSaveFailed" });
    } finally {
      rmSync(tmp.file + ".tmp", { recursive: true });
    }
    expect(log).toHaveBeenCalled();
    expect((await db.getData()).events).toHaveLength(2);
  });
});

describe("deleteEvent", () => {
  it("is for admins and the event's organizer, not editors", async () => {
    await auth.setSession(editor);
    await expect(actions.deleteEvent(1)).rejects.toThrow("forbidden");
    await auth.setSession(orgA);
    await expect(actions.deleteEvent(2)).rejects.toThrow("forbidden");
    await actions.deleteEvent(1);
    expect(await event(1)).toBeUndefined();
  });
});

describe("saveMatch", () => {
  beforeEach(async () => {
    await db.mutate((d) => void (d.events[0].bracket = makeBracket(["A", "B", "C", "D"].map(T), false)));
    await auth.setSession(orgA);
  });
  const save = (fields: Record<string, string>) => actions.saveMatch(1, 0, 0, {}, form(fields));
  const result = async () => (await event(1))?.bracket?.res[0]?.[0];

  it("saves a score and works out the winner", async () => {
    expect(await save({ sa: "1", sb: "3" })).toMatchObject({ ok: true });
    expect(await result()).toMatchObject({ sa: 1, sb: 3, w: 1 });
  });

  it.each([["-1", "0"], ["abc", "1"], ["1.5", "1"], ["1000", "0"]])("refuses the score %s–%s", async (sa, sb) => {
    expect(await save({ sa, sb })).toEqual({ error: "tBadScore" });
    expect(await result()).toBeUndefined();
  });

  it("needs a winner picked for a draw", async () => {
    expect(await save({ sa: "2", sb: "2" })).toEqual({ error: "tTieDraw" });
    expect(await save({ sa: "2", sb: "2", w: "7" })).toEqual({ error: "tTieDraw" });
    expect(await save({ sa: "2", sb: "2", w: "0" })).toMatchObject({ ok: true });
    expect(await result()).toMatchObject({ w: 0 });
  });
});

describe("admin-only actions", () => {
  it("refuse editors", async () => {
    await auth.setSession(editor);
    await expect(actions.deleteAd(1)).rejects.toThrow("forbidden");
    await expect(actions.addStaff({}, form({}))).rejects.toThrow("forbidden");
  });

  it("log a removed team member out straight away", async () => {
    await auth.setSession(editor);
    const editorCookies = new Map(jar);
    await auth.setSession(admin);
    await actions.removeStaff(editor.phone);
    jar.clear();
    editorCookies.forEach((v, k) => jar.set(k, v));
    expect(await auth.getSession()).toBeNull();
  });
});

describe("login", () => {
  it("registers a new number as an unverified organizer", async () => {
    const phone = "9811111199";
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const otp = await auth.createOtp(phone);
    if (!("code" in otp)) throw new Error("no code");
    expect(await actions.verifyCode({ step: "code" }, form({ phone, code: otp.code }))).toEqual({ step: "register", phone });
    await expect(actions.registerOrg({ step: "register" }, form({ nameNe: "नयाँ क्लब", nameEn: "New Club" }))).rejects.toThrow("redirect:/dashboard");
    expect((await db.getData()).organizers.at(-1)).toMatchObject({ id: "new-club", phone, verified: false });
    expect(await auth.getSession()).toEqual({ role: "org", phone, orgId: "new-club" });
  });
});
