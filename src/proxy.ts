import { NextResponse, type NextRequest } from "next/server";
import { RENEW_AFTER_SECONDS, SESSION_COOKIE, SESSION_DAYS, signSession, verifySession } from "@/lib/jwt";
import { can, type Action } from "@/lib/permissions";

/**
 * A quick first check for dashboard pages, using only the JWT (no database):
 * - no valid token: go to the login page
 * - a role that can't use the section: go to the dashboard overview
 * - a token older than a day: issue a fresh one, so active people stay logged in (sliding expiry)
 *
 * This is not the security boundary. Every page and server action still checks the session against
 * the data (lib/auth.ts) and the permissions (lib/permissions.ts) before doing anything.
 */
const SECTIONS: [prefix: string, action: Action][] = [
  ["/dashboard/ads", "ad:manage"],
  ["/dashboard/team", "team:manage"],
  ["/dashboard/organizers", "organizer:verify"],
];

export async function proxy(req: NextRequest) {
  const tok = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!tok) return NextResponse.redirect(new URL("/login", req.url));

  const { pathname } = req.nextUrl;
  const section = SECTIONS.find(([prefix]) => pathname === prefix || pathname.startsWith(prefix + "/"));
  if (section && !can(tok.session, section[1])) return NextResponse.redirect(new URL("/dashboard", req.url));

  const res = NextResponse.next();
  if (Date.now() / 1000 - tok.iat > RENEW_AFTER_SECONDS) {
    res.cookies.set(SESSION_COOKIE, await signSession(tok.session, tok.ver), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_DAYS * 86400,
    });
  }
  return res;
}

export const config = { matcher: ["/dashboard/:path*"] };
