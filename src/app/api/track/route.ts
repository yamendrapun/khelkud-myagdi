import { NextResponse } from "next/server";
import { mutate } from "@/lib/db";

/**
 * Counts event page views and ad views/clicks.
 * Body: { kind: "event" | "adView" | "adClick", id: number }
 * The browser sends each event view once per visit and each ad view once per page.
 */
export async function POST(req: Request) {
  let body: { kind?: string; id?: number };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const id = Number(body.id);
  if (!Number.isInteger(id)) return NextResponse.json({ ok: false }, { status: 400 });

  // Ignore obvious bots and link-preview crawlers.
  const ua = req.headers.get("user-agent") ?? "";
  if (/bot|crawl|spider|facebookexternalhit|preview/i.test(ua)) return NextResponse.json({ ok: true });

  await mutate((d) => {
    if (body.kind === "event") {
      const e = d.events.find((x) => x.id === id);
      if (e) e.views++;
    } else if (body.kind === "adView" || body.kind === "adClick") {
      const a = d.ads.find((x) => x.id === id);
      if (a) body.kind === "adView" ? a.views++ : a.clicks++;
    }
  });
  return NextResponse.json({ ok: true });
}
