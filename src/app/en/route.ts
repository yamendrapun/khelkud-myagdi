import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/** The site opens in Nepali. A link to /en, such as the one in a portfolio, opens it in English. */
export async function GET() {
  const c = await cookies();
  c.set("lang", "en", { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  redirect("/");
}
