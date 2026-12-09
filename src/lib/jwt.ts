import { jwtVerify, SignJWT } from "jose";
import type { Session } from "./types";

/**
 * Login tokens as standard JWTs (HS256, signed with SESSION_SECRET), kept in httpOnly cookies.
 *
 * A session token carries who someone is (`sub` = phone number), their role, their organizer id,
 * and `ver`, their session version. Raising the version (logging out everywhere) cancels every
 * token issued before. The token is only a claim: server code still checks the role against the
 * data on every request (see getSession in auth.ts), so a demoted person loses access straight away.
 *
 * No "server-only" import, because proxy.ts uses this too.
 */

export const SESSION_COOKIE = "mm_session";
export const PHONE_COOKIE = "mm_phone_ok";

const ISSUER = "khelkud-myagdi";
const ALG = "HS256";
/** How long a session lasts without activity; proxy.ts renews it once a day while it's being used. */
export const SESSION_DAYS = 7;
export const RENEW_AFTER_SECONDS = 24 * 3600;

export function sessionSecret(): string {
  const s = process.env.SESSION_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") throw new Error("Set SESSION_SECRET in your environment before running in production.");
  return "dev-only-secret-change-me";
}

const key = () => new TextEncoder().encode(sessionSecret());

export type SessionToken = { session: Session; ver: number; iat: number };

export async function signSession(s: Session, ver: number): Promise<string> {
  return new SignJWT({ role: s.role, ...(s.role === "org" ? { orgId: s.orgId } : {}), ver })
    .setProtectedHeader({ alg: ALG, typ: "JWT" })
    .setSubject(s.phone)
    .setIssuer(ISSUER)
    .setAudience("session")
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(key());
}

/** The session in a token, or null if it is missing, expired, tampered with or malformed. */
export async function verifySession(token: string | undefined): Promise<SessionToken | null> {
  if (!token) return null;
  try {
    const { payload: p } = await jwtVerify(token, key(), { algorithms: [ALG], issuer: ISSUER, audience: "session" });
    const phone = p.sub;
    const ver = typeof p.ver === "number" ? p.ver : -1;
    if (!phone || ver < 0 || typeof p.iat !== "number") return null;
    if (p.role === "admin" || p.role === "editor") return { session: { role: p.role, phone }, ver, iat: p.iat };
    if (p.role === "org" && typeof p.orgId === "string") return { session: { role: "org", phone, orgId: p.orgId }, ver, iat: p.iat };
    return null;
  } catch {
    return null;
  }
}

/** Short-lived proof that a new phone number passed the code check, so it can register as an organizer. */
export async function signPhoneProof(phone: string): Promise<string> {
  return new SignJWT({}).setProtectedHeader({ alg: ALG, typ: "JWT" }).setSubject(phone).setIssuer(ISSUER).setAudience("register").setIssuedAt().setExpirationTime("15m").sign(key());
}

export async function verifyPhoneProof(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: [ALG], issuer: ISSUER, audience: "register" });
    return payload.sub ?? null;
  } catch {
    return null;
  }
}
