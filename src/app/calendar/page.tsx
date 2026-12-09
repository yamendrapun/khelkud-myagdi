import Link from "next/link";
import type { Metadata } from "next";
import { AdSlot } from "@/components/ad-slot";
import { Icon } from "@/components/icon";
import { getLang } from "@/lib/auth";
import {
  adToBs,
  BS_EN,
  BS_NE,
  BS_YEARS,
  bsMonthStart,
  DAY,
  DOW_SHORT_EN,
  DOW_SHORT_NE,
  MON_EN_LONG,
  num,
  shortDate,
  toIso,
  toMs,
  todayIso,
} from "@/lib/dates";
import { getData } from "@/lib/db";
import { CAT_INFO, L, t } from "@/lib/i18n";
import { activeAds, sortByDate } from "@/lib/queries";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: t(await getLang(), "calTitle") };
}

type View = { y: number; m: number; start: number; len: number; head: string; prev?: string; next?: string };

function bsView(y: number, m: number, lang: "ne" | "en"): View | null {
  if (!BS_YEARS[y] || m < 0 || m > 11) return null;
  const start = bsMonthStart(y, m);
  const len = BS_YEARS[y].m[m];
  const py = m === 0 ? y - 1 : y;
  const pm = m === 0 ? 11 : m - 1;
  const ny = m === 11 ? y + 1 : y;
  const nm = m === 11 ? 0 : m + 1;
  return {
    y,
    m,
    start,
    len,
    head: lang === "ne" ? `${BS_NE[m]} ${num(y, lang)}` : `${BS_EN[m]} ${y} BS`,
    prev: BS_YEARS[py] ? `/calendar?y=${py}&m=${pm}` : undefined,
    next: BS_YEARS[ny] ? `/calendar?y=${ny}&m=${nm}` : undefined,
  };
}

function adView(y: number, m: number): View {
  const start = Date.UTC(y, m, 1);
  const len = new Date(Date.UTC(y, m + 1, 1) - DAY).getUTCDate();
  const py = m === 0 ? y - 1 : y;
  const ny = m === 11 ? y + 1 : y;
  return {
    y,
    m,
    start,
    len,
    head: `${MON_EN_LONG[m]} ${y}`,
    prev: `/calendar?y=${py}&m=${(m + 11) % 12}`,
    next: `/calendar?y=${ny}&m=${(m + 1) % 12}`,
  };
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ y?: string; m?: string }> }) {
  const lang = await getLang();
  const sp = await searchParams;
  const d = await getData();
  const today = todayIso();
  const tms = toMs(today);

  let v: View | null = null;
  if (lang === "ne") {
    const cur = adToBs(tms);
    v = bsView(Number(sp.y ?? cur?.y), Number(sp.m ?? cur?.m), lang) ?? (cur ? bsView(cur.y, cur.m, lang) : null);
  }
  if (!v) {
    const x = new Date(tms);
    const y = Number(sp.y);
    const m = Number(sp.m);
    v = y > 1999 && y < 2100 && m >= 0 && m <= 11 ? adView(y, m) : adView(x.getUTCFullYear(), x.getUTCMonth());
  }
  const bsMode = lang === "ne" && !!BS_YEARS[v.y];

  const first = toIso(v.start);
  const last = toIso(v.start + (v.len - 1) * DAY);
  const inMonth = sortByDate(d.events.filter((e) => e.start <= last && (e.end || e.start) >= first));
  const lead = new Date(v.start).getUTCDay();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: v.len }, (_, i) => v.start + i * DAY)];
  while (cells.length % 7) cells.push(null);
  const dows = lang === "ne" ? DOW_SHORT_NE : DOW_SHORT_EN;

  return (
    <div className="container-page py-8">
      <h1 className="text-3xl font-extrabold text-secondary">{t(lang, "calTitle")}</h1>
      <p className="mt-1 text-muted-foreground">{t(lang, "calSub")}</p>

      <div className="mt-6 grid gap-6 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between gap-2 border-b p-3">
            {v.prev ? (
              <Link href={v.prev} aria-label={t(lang, "prevMonth")} className="grid size-9 place-items-center rounded-md border hover:bg-muted">
                <Icon name="chevL" />
              </Link>
            ) : (
              <span className="size-9" />
            )}
            <div className="text-center">
              <p className="text-xl font-extrabold">{v.head}</p>
            </div>
            <div className="flex gap-2">
              <Link href="/calendar" className="hidden h-9 items-center rounded-md border px-3 text-sm font-semibold hover:bg-muted sm:inline-flex">
                {t(lang, "calToday")}
              </Link>
              {v.next ? (
                <Link href={v.next} aria-label={t(lang, "nextMonth")} className="grid size-9 place-items-center rounded-md border hover:bg-muted">
                  <Icon name="chevR" />
                </Link>
              ) : (
                <span className="size-9" />
              )}
            </div>
          </div>
          <div className="grid grid-cols-7 border-b bg-muted/50 text-center text-xs font-bold text-muted-foreground">
            {dows.map((x, i) => (
              <div key={x} className={cn("py-2", i === 6 && "text-primary")}>
                {x}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((ms, i) => {
              if (ms === null) return <div key={i} className="min-h-16 border-r border-b bg-muted/30 md:min-h-24" />;
              const iso = toIso(ms);
              const evs = inMonth.filter((e) => e.start <= iso && (e.end || e.start) >= iso);
              const bs = adToBs(ms);
              const dayMain = bsMode && bs ? num(bs.d, lang) : String(new Date(ms).getUTCDate());
              return (
                <div key={i} className={cn("min-h-16 border-r border-b p-1 md:min-h-24 md:p-1.5", iso === today && "bg-accent/15")}>
                  <div className="flex items-baseline justify-between">
                    <span className={cn("text-sm font-bold", iso === today && "grid size-6 place-items-center rounded-full bg-primary text-white", i % 7 === 6 && iso !== today && "text-primary")}>
                      {dayMain}
                    </span>
                  </div>
                  <div className="mt-1 grid gap-0.5">
                    {evs.slice(0, 3).map((e) => (
                      <Link
                        key={e.id}
                        href={`/events/${e.id}`}
                        title={L(e.title, lang)}
                        className="truncate rounded px-1 text-[10px] leading-4 font-semibold text-white md:text-[11px]"
                        style={{ background: CAT_INFO[e.cat].color }}
                      >
                        <span className="hidden md:inline">{L(e.title, lang)}</span>
                        <span className="md:hidden">•</span>
                      </Link>
                    ))}
                    {evs.length > 3 ? <span className="text-[10px] text-muted-foreground">+{num(evs.length - 3, lang)}</span> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="grid content-start gap-4">
          <div className="rounded-xl border bg-card p-4">
            <p className="mb-3 font-bold">{v.head}</p>
            <div className="grid gap-2">
              {inMonth.length ? (
                inMonth.map((e) => (
                  <Link key={e.id} href={`/events/${e.id}`} className="flex items-center gap-3 rounded-md p-1.5 hover:bg-muted">
                    <span className="h-9 w-1 rounded-full" style={{ background: CAT_INFO[e.cat].color }} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{L(e.title, lang)}</span>
                      <span className="block text-xs text-muted-foreground">
                        {shortDate(e.start, lang)} · {L(d.places[e.place], lang)}
                      </span>
                    </span>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">{t(lang, "noMatch")}</p>
              )}
            </div>
          </div>
          <AdSlot ads={activeAds(d, "side")} lang={lang} compact label={t(lang, "adLabel")} emptyTitle={t(lang, "adHere")} emptySub={t(lang, "adHereSub")} />
        </aside>
      </div>
    </div>
  );
}
