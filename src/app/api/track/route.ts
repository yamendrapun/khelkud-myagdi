import { NextResponse } from "next/server";
import { getData, mutate } from "@/lib/db";
import { allow, clientIp } from "@/lib/rate-limit";

/** How long the same visitor's repeat views or clicks of the same item are ignored, in seconds. */
const REPEAT_AFTER = { event: 30 * 60, adView: 60, adClick: 30 * 60 };
type Kind = keyof typeof REPEAT_AFTER;
const isKind = (k: unknown): k is Kind => typeof k === "string" && Object.hasOwn(REPEAT_AFTER, k);

/** Most counts accepted from one IP address in 10 minutes. High, because mobile users often share an address. */
const IP_MAX = 300;

/**
 * Counts event page views and ad views/clicks.
 * Body: { kind: "event" | "adView" | "adClick", id: number }
 * The browser sends each event view once per visit and each ad view once per page. Repeats are
 * also ignored here, so the numbers can't be raised just by sending the same request again.
 */
export async function POST(req: Request) {
  let body: { kind?: unknown; id?: unknown } | null;
  try {
    body = JSON.parse(await req.text());
  } catch {
    body = null;
  }
  const kind = body?.kind;
  const id = body?.id;
  if (!isKind(kind) || typeof id !== "number" || !Number.isInteger(id)) return NextResponse.json({ ok: false }, { status: 400 });

  // Ignore obvious bots and link-preview crawlers.
  const ua = req.headers.get("user-agent") ?? "";
  if (/bot|crawl|spider|facebookexternalhit|preview/i.test(ua)) return NextResponse.json({ ok: true });

  // Check before writing: every write saves the whole data document.
  const d = await getData();
  if (!(kind === "event" ? d.events : d.ads).some((x) => x.id === id)) return NextResponse.json({ ok: true });

  const ip = clientIp(req.headers) ?? "unknown";
  if (!(await allow(`track:${ip}`, IP_MAX, 600))) return NextResponse.json({ ok: true });
  if (!(await allow(`track:${ip}:${ua}:${kind}:${id}`, 1, REPEAT_AFTER[kind]))) return NextResponse.json({ ok: true });

  await mutate((d) => {
    if (kind === "event") {
      const e = d.events.find((x) => x.id === id);
      if (e) e.views++;
    } else {
      const a = d.ads.find((x) => x.id === id);
      if (a) a[kind === "adView" ? "views" : "clicks"]++;
    }
  });
  return NextResponse.json({ ok: true });
}
