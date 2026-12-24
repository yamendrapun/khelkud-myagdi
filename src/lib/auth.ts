import "server-only";
import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getData } from "./db";
import { sessionStillValid } from "./permissions";
import { pool, ready, tx, usePostgres } from "./pg";
import { PHONE_COOKIE, SESSION_COOKIE, SESSION_DAYS, sessionSecret, signPhoneProof, signSession, verifyPhoneProof, verifySession } from "./jwt";
import { allow, clientIp } from "./rate-limit";
import type { Data, Lang, Session } from "./types";

/* ---------------- Language ---------------- */
export async function getLang(): Promise<Lang> {
  const c = await cookies();
  return c.get("lang")?.value === "en" ? "en" : "ne";
}

/* ---------------- Sessions (JWT cookies, see jwt.ts) ---------------- */
const cookieOpts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };

/** Someone's current session version; tokens with an older version are no longer accepted. */
export const sessionVersion = (d: Pick<Data, "sessionVersions">, phone: string) => d.sessionVersions?.[phone] ?? 0;

export async function getSession(): Promise<Session | null> {
  const c = await cookies();
  const tok = await verifySession(c.get(SESSION_COOKIE)?.value);
  if (!tok) return null;
  // The token only says who someone was at login. Check it against the data on every request, so
  // logging out everywhere, removing or demoting a team member, or deleting an organizer takes effect straight away.
  const d = await getData();
  if (tok.ver !== sessionVersion(d, tok.session.phone)) return null;
  return sessionStillValid(d, tok.session, ownerPhones()) ? tok.session : null;
}

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

export async function setSession(s: Session) {
  const c = await cookies();
  const token = await signSession(s, sessionVersion(await getData(), s.phone));
  c.set(SESSION_COOKIE, token, { ...cookieOpts, maxAge: SESSION_DAYS * 86400 });
  c.delete(PHONE_COOKIE);
}

export async function clearSession() {
  const c = await cookies();
  c.delete(SESSION_COOKIE);
}

/** After a correct code for a new number, remember the number for 15 minutes so the person can register. */
export async function setVerifiedPhone(phone: string) {
  const c = await cookies();
  c.set(PHONE_COOKIE, await signPhoneProof(phone), { ...cookieOpts, maxAge: 15 * 60 });
}

export async function getVerifiedPhone(): Promise<string | null> {
  const c = await cookies();
  return verifyPhoneProof(c.get(PHONE_COOKIE)?.value);
}

/* ---------------- Owners ---------------- */
/** The site owners: always admins, set with the ADMIN_PHONES setting (9800000000 by default outside production). */
export function ownerPhones(): string[] {
  return (process.env.ADMIN_PHONES ?? (process.env.NODE_ENV === "production" ? "" : "9800000000"))
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}

export const isOwnerPhone = (phone: string) => ownerPhones().includes(phone);

/* ---------------- One-time codes ----------------
 * A code is valid for 5 minutes with 5 tries, and a new one can be sent after 30 s.
 * With DATABASE_URL set, codes live in the otp_codes table so every server instance
 * sees them (needed on serverless hosts). Otherwise they are kept in process memory.
 * Only a keyed hash of each code is stored.
 * Each new code brings 5 new tries, so the number of codes is limited too: per phone number (stops
 * guessing one person's code) and per IP address (stops running up the SMS bill). Demo mode skips
 * these limits, because it shows the code on screen, sends no SMS and its sample accounts are shared.
 */
const OTP_TTL = 5 * 60e3;
const OTP_TRIES = 5;
const OTP_RESEND = 30e3;
const HOUR = 3600;
const CODES_PER_PHONE_HOUR = 5;
const CODES_PER_PHONE_DAY = 15;
/** Higher than for a phone, because mobile users often share an IP address. */
const CODES_PER_IP_HOUR = 30;

async function mayRequestCode(phone: string): Promise<boolean> {
  if (demoOtp()) return true;
  const ip = clientIp(await headers());
  // The IP address comes first, so someone over that limit can't also use up another person's codes.
  if (ip && !(await allow(`otp:ip:${ip}`, CODES_PER_IP_HOUR, HOUR))) return false;
  return (await allow(`otp:hour:${phone}`, CODES_PER_PHONE_HOUR, HOUR)) && (await allow(`otp:day:${phone}`, CODES_PER_PHONE_DAY, 24 * HOUR));
}

/** When the last code was sent to this number (ms), or null. */
async function lastSentAt(phone: string): Promise<number | null> {
  if (!usePostgres()) return otps.get(phone)?.sentAt ?? null;
  await ready();
  const { rows } = await pool().query<{ sent_at: Date }>("SELECT sent_at FROM otp_codes WHERE phone = $1", [phone]);
  return rows[0]?.sent_at.getTime() ?? null;
}

type Otp = { hash: string; exp: number; tries: number; sentAt: number };
const g = globalThis as unknown as { __melaOtp?: Map<string, Otp> };
const otps: Map<string, Otp> = (g.__melaOtp ??= new Map());

const hashCode = (phone: string, code: string) => crypto.createHmac("sha256", sessionSecret()).update(`${phone}:${code}`).digest("base64url");
const sameHash = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const demoOtp = () => (process.env.DEMO_OTP ?? (process.env.NODE_ENV === "production" ? "false" : "true")) === "true";

export { asciiDigits, normalizePhone } from "./utils";
export const validPhone = (p: string) => /^9[78]\d{8}$/.test(p);

export async function createOtp(phone: string): Promise<{ code: string } | { wait: number } | { limited: true }> {
  // Asking again too soon doesn't count towards the limits.
  const last = await lastSentAt(phone);
  if (last !== null && Date.now() - last < OTP_RESEND) return { wait: Math.max(1, Math.ceil((OTP_RESEND - (Date.now() - last)) / 1000)) };
  if (!(await mayRequestCode(phone))) return { limited: true };

  const code = String(crypto.randomInt(0, 1e6)).padStart(6, "0");
  const hash = hashCode(phone, code);
  const now = Date.now();

  if (usePostgres()) {
    // Insert, or replace an older code only once the resend wait has passed.
    const sent = await tx(async (c) => {
      const r = await c.query(
        `INSERT INTO otp_codes (phone, code_hash, expires_at, sent_at, tries)
         VALUES ($1, $2, $3, $4, 0)
         ON CONFLICT (phone) DO UPDATE
           SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, sent_at = EXCLUDED.sent_at, tries = 0
           WHERE otp_codes.sent_at <= $4::timestamptz - interval '30 seconds'
         RETURNING phone`,
        [phone, hash, new Date(now + OTP_TTL), new Date(now)],
      );
      if (r.rowCount) return null;
      const { rows } = await c.query<{ sent_at: Date }>("SELECT sent_at FROM otp_codes WHERE phone = $1", [phone]);
      return rows[0]?.sent_at.getTime() ?? now;
    });
    if (sent !== null) return { wait: Math.max(1, Math.ceil((OTP_RESEND - (now - sent)) / 1000)) };
  } else {
    otps.set(phone, { hash, exp: now + OTP_TTL, tries: 0, sentAt: now });
  }

  await sendSms(phone, `Khelkud Myagdi login code: ${code}`);
  return { code };
}

export async function checkOtp(phone: string, code: string): Promise<boolean> {
  const hash = hashCode(phone, code.trim());

  if (usePostgres()) {
    return tx(async (c) => {
      // Count the try first, so wrong guesses use up the 5 tries even when requests race.
      const { rows } = await c.query<{ code_hash: string }>(
        `UPDATE otp_codes SET tries = tries + 1
         WHERE phone = $1 AND expires_at > now() AND tries < $2
         RETURNING code_hash`,
        [phone, OTP_TRIES],
      );
      if (!rows[0] || !sameHash(rows[0].code_hash, hash)) return false;
      await c.query("DELETE FROM otp_codes WHERE phone = $1", [phone]);
      return true;
    });
  }

  const o = otps.get(phone);
  if (!o || o.exp < Date.now() || o.tries >= OTP_TRIES) return false;
  o.tries++;
  if (!sameHash(o.hash, hash)) return false;
  otps.delete(phone);
  return true;
}

async function sendSms(phone: string, text: string) {
  if (demoOtp()) return; // The code is shown on the login page, so demo visitors never cost an SMS.
  // TODO: call your SMS provider's API here (e.g. Sparrow SMS or Aakash SMS).
  // Never log the text in production: anyone who can read the logs could log in with the code.
  if (process.env.NODE_ENV === "production") console.error("[sms] No SMS gateway is connected, so the login code was not sent. See sendSms() in src/lib/auth.ts.");
  else console.log(`[sms] to ${phone}: ${text}`);
}
