import { SignJWT, decodeJwt, decodeProtectedHeader } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SESSION_DAYS, signPhoneProof, signSession, verifyPhoneProof, verifySession } from "./jwt";
import type { Session } from "./types";

const editor: Session = { role: "editor", phone: "9800000001" };
const org: Session = { role: "org", phone: "9800000002", orgId: "org-a" };

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("session tokens", () => {
  it("are standard HS256 JWTs with the expected claims", async () => {
    const token = await signSession(org, 3);
    expect(decodeProtectedHeader(token)).toEqual({ alg: "HS256", typ: "JWT" });
    const claims = decodeJwt(token);
    expect(claims).toMatchObject({ sub: "9800000002", role: "org", orgId: "org-a", ver: 3, iss: "khelkud-myagdi", aud: "session" });
    expect(claims.exp! - claims.iat!).toBe(SESSION_DAYS * 86400);
  });

  it("round-trip for every role", async () => {
    for (const s of [{ role: "admin", phone: "9800000000" } as Session, editor, org]) {
      expect((await verifySession(await signSession(s, 0)))?.session).toEqual(s);
    }
  });

  it("reject a token whose payload was changed", async () => {
    const [h, , sig] = (await signSession(editor, 0)).split(".");
    const forged = Buffer.from(JSON.stringify({ ...decodeJwt(await signSession(editor, 0)), role: "admin" })).toString("base64url");
    expect(await verifySession(`${h}.${forged}.${sig}`)).toBeNull();
  });

  it("reject a token signed with another secret", async () => {
    const token = await signSession(editor, 0);
    vi.stubEnv("SESSION_SECRET", "a-different-secret");
    expect(await verifySession(token)).toBeNull();
  });

  it("reject an unsigned (alg: none) token", async () => {
    const body = Buffer.from(JSON.stringify({ sub: "9800000000", role: "admin", ver: 0, iss: "khelkud-myagdi", aud: "session", iat: 1, exp: 9e9 })).toString("base64url");
    const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    expect(await verifySession(`${header}.${body}.`)).toBeNull();
  });

  it("expire after the session length", async () => {
    vi.useFakeTimers();
    const token = await signSession(editor, 0);
    vi.setSystemTime(Date.now() + (SESSION_DAYS * 86400 - 60) * 1000);
    expect(await verifySession(token)).not.toBeNull();
    vi.setSystemTime(Date.now() + 120 * 1000);
    expect(await verifySession(token)).toBeNull();
  });

  it("reject tokens meant for something else, or with an unknown role", async () => {
    expect(await verifySession(await signPhoneProof("9800000001"))).toBeNull();
    const key = new TextEncoder().encode("dev-only-secret-change-me");
    const odd = await new SignJWT({ role: "superuser", ver: 0 }).setProtectedHeader({ alg: "HS256" }).setSubject("1").setIssuer("khelkud-myagdi").setAudience("session").setIssuedAt().setExpirationTime("1h").sign(key);
    expect(await verifySession(odd)).toBeNull();
    expect(await verifySession(undefined)).toBeNull();
    expect(await verifySession("not-a-jwt")).toBeNull();
  });
});

describe("phone proofs", () => {
  it("carry the phone number for 15 minutes and can't be used as a session", async () => {
    vi.useFakeTimers();
    const proof = await signPhoneProof("9811111111");
    expect(await verifyPhoneProof(proof)).toBe("9811111111");
    expect(await verifyPhoneProof(await signSession(editor, 0))).toBeNull();
    vi.setSystemTime(Date.now() + 16 * 60 * 1000);
    expect(await verifyPhoneProof(proof)).toBeNull();
  });
});
