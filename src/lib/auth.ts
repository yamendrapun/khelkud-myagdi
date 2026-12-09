import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getData } from "./db";
import type { Lang, Session } from "./types";

/* ---------------- Language ---------------- */
export async function getLang(): Promise<Lang> {
  const c = await cookies();
  return c.get("lang")?.value === "en" ? "en" : "ne";
}

/* ---------------- Signed cookies ---------------- */
function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") throw new Error("Set SESSION_SECRET in your environment before running in production.");
  return "dev-only-secret-change-me";
}

function sign(payload: object): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

function unsign<T>(token: string | undefined): T | null {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const want = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(mac);
  const b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString()) as T & { exp: number };
    return p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}

const SESSION_COOKIE = "mm_session";
const PHONE_COOKIE = "mm_phone_ok";
const cookieOpts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };

/* ---------------- Sessions ---------------- */
export async function getSession(): Promise<Session | null> {
  const c = await cookies();
  const s = unsign<Session>(c.get(SESSION_COOKIE)?.value);
  if (!s) return null;
  if (s.role === "org") {
    // The account must still exist.
    const d = await getData();
    if (!d.organizers.some((o) => o.id === s.orgId)) return null;
  }
  return s;
}

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

export async function setSession(s: Session) {
  const c = await cookies();
  const days = 30;
  c.set(SESSION_COOKIE, sign({ ...s, exp: Date.now() + days * 864e5 }), { ...cookieOpts, maxAge: days * 86400 });
  c.delete(PHONE_COOKIE);
}

export async function clearSession() {
  const c = await cookies();
  c.delete(SESSION_COOKIE);
}

/** After a correct code for a new number, remember the number for 15 minutes so the person can register. */
export async function setVerifiedPhone(phone: string) {
  const c = await cookies();
  c.set(PHONE_COOKIE, sign({ phone, exp: Date.now() + 15 * 60e3 }), { ...cookieOpts, maxAge: 15 * 60 });
}

export async function getVerifiedPhone(): Promise<string | null> {
  const c = await cookies();
  return unsign<{ phone: string }>(c.get(PHONE_COOKIE)?.value)?.phone ?? null;
}

/* ---------------- Admins ---------------- */
export function isAdminPhone(phone: string): boolean {
  const list = (process.env.ADMIN_PHONES ?? (process.env.NODE_ENV === "production" ? "" : "9800000000"))
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return list.includes(phone);
}

/* ---------------- One-time codes ----------------
 * Codes are kept in server memory for 5 minutes, with 5 tries.
 * sendSms() only logs for now: connect an SMS gateway (e.g. Sparrow SMS or Aakash SMS) there.
 */
type Otp = { code: string; exp: number; tries: number; sentAt: number };
const g = globalThis as unknown as { __melaOtp?: Map<string, Otp> };
const otps: Map<string, Otp> = (g.__melaOtp ??= new Map());

export const demoOtp = () => (process.env.DEMO_OTP ?? (process.env.NODE_ENV === "production" ? "false" : "true")) === "true";

export { asciiDigits, normalizePhone } from "./utils";
export const validPhone = (p: string) => /^9[78]\d{8}$/.test(p);

export async function createOtp(phone: string): Promise<{ code: string } | { wait: number }> {
  const prev = otps.get(phone);
  if (prev && Date.now() - prev.sentAt < 30e3) return { wait: Math.ceil((30e3 - (Date.now() - prev.sentAt)) / 1000) };
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, "0");
  otps.set(phone, { code, exp: Date.now() + 5 * 60e3, tries: 0, sentAt: Date.now() });
  await sendSms(phone, `Khelkud Myagdi login code: ${code}`);
  return { code };
}

export function checkOtp(phone: string, code: string): boolean {
  const o = otps.get(phone);
  if (!o || o.exp < Date.now() || o.tries >= 5) return false;
  o.tries++;
  if (o.code !== code.trim()) return false;
  otps.delete(phone);
  return true;
}

async function sendSms(phone: string, text: string) {
  // TODO: call your SMS provider's API here.
  console.log(`[sms] to ${phone}: ${text}`);
}
