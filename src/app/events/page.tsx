import Link from "next/link";
import type { Metadata } from "next";
import { AdSlot } from "@/components/ad-slot";
import { EventCard } from "@/components/event-bits";
import { Icon } from "@/components/icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { getLang } from "@/lib/auth";
import { adToBs, BS_NE, bsYearOf, MON_EN_LONG, num, statusOf, toMs, todayIso } from "@/lib/dates";
import { CAT_INFO, L, t, type DictKey } from "@/lib/i18n";
import { getData } from "@/lib/db";
import { activeAds, orgMap, publicBracket, sortByDate } from "@/lib/queries";
import { CATEGORIES, type EventItem, type Lang } from "@/lib/types";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: t(await getLang(), "allTitle") };
}

type SP = Promise<{ q?: string; cat?: string; place?: string; when?: string; year?: string; show?: string }>;

const TABS = ["upcoming", "month", "past"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, DictKey> = { upcoming: "wUpcoming", month: "wMonth", past: "wPast" };
const PAGE = 12;

/** Month heading for a group: BS month in Nepali, AD month in English (matching how each language shows dates). */
function monthOf(iso: string, lang: Lang): { key: string; label: string } {
  if (lang === "ne") {
    const b = adToBs(toMs(iso));
    if (b) return { key: `${b.y}-${String(b.m).padStart(2, "0")}`, label: `${BS_NE[b.m]} ${num(b.y, lang)}` };
  }
  const [y, m] = iso.split("-").map(Number);
  return { key: iso.slice(0, 7), label: `${MON_EN_LONG[m - 1]} ${y}` };
}

export default async function EventsPage({ searchParams }: { searchParams: SP }) {
  const lang = await getLang();
  const sp = await searchParams;
  const d = await getData();
  const orgs = orgMap(d);
  const today = todayIso();
  const q = (sp.q ?? "").trim().toLowerCase();
  const cat = sp.cat ?? "";
  const place = sp.place ?? "";
  const tab: Tab = (TABS as readonly string[]).includes(sp.when ?? "") ? (sp.when as Tab) : "upcoming";
  const show = Math.min(500, Math.max(PAGE, Math.floor(Number(sp.show)) || PAGE));

  const sameMonth = (e: EventItem) => monthOf(e.start, lang).key === monthOf(today, lang).key;
  const hay = (e: EventItem) =>
    [e.title.en, e.title.ne, e.desc.en, e.desc.ne, orgs[e.organizerId]?.name.en, orgs[e.organizerId]?.name.ne, d.places[e.place]?.en, d.places[e.place]?.ne, CAT_INFO[e.cat].en, CAT_INFO[e.cat].ne, ...(publicBracket(e)?.teams.flatMap((x) => [x.en, x.ne]) ?? [])]
      .join(" ")
      .toLowerCase();

  // Search, place and category apply to every tab, so the tab counts match what each tab will show.
  const base = sortByDate(d.events).filter((e) => (!cat || e.cat === cat) && (!place || e.place === place) && (!q || hay(e).includes(q)));
  const byTab: Record<Tab, EventItem[]> = {
    upcoming: base.filter((e) => statusOf(e, today) !== "finished"),
    month: base.filter(sameMonth),
    past: base.filter((e) => statusOf(e, today) === "finished").reverse(),
  };

  // Years only matter when looking back, and only once there is more than one.
  const pastYears = [...new Set(byTab.past.map((e) => bsYearOf(e.start)))].sort((a, b) => b - a);
  const showYears = tab === "past" && pastYears.length > 1;
  const year = showYears && pastYears.includes(Number(sp.year)) ? Number(sp.year) : null;

  const list = year === null ? byTab[tab] : byTab[tab].filter((e) => bsYearOf(e.start) === year);
  const visible = list.slice(0, show);

  // Group by month; on the Upcoming tab, events already under way come first under "On now".
  const groups: { key: string; label: string; items: EventItem[] }[] = [];
  for (const e of visible) {
    const g = tab === "upcoming" && statusOf(e, today) === "live" ? { key: "live", label: t(lang, "stLive") } : monthOf(e.start, lang);
    const last = groups[groups.length - 1];
    if (last?.key === g.key) last.items.push(e);
    else groups.push({ ...g, items: [e] });
  }

  const ads = activeAds(d, "list");
  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams({
      ...(sp.q && { q: sp.q }),
      ...(place && { place }),
      ...(cat && { cat }),
      ...(tab !== "upcoming" && { when: tab }),
      ...(year !== null && { year: String(year) }),
      ...patch,
    });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    const str = p.toString();
    return `/events${str ? "?" + str : ""}`;
  };
  const filtered = !!(q || place || cat || year !== null);

  return (
    <div className="container-page py-8">
      <h1 className="text-3xl font-extrabold text-secondary">{t(lang, "allTitle")}</h1>
      <p className="mt-1 text-muted-foreground">{t(lang, "allSub")}</p>

      <nav aria-label={t(lang, "whenNav")} className="mt-5 inline-flex rounded-lg border bg-card p-1">
        {TABS.map((k) => (
          <Link
            key={k}
            href={qs({ when: k === "upcoming" ? "" : k, year: "", show: "" })}
            aria-current={tab === k ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground",
              tab === k && "bg-secondary text-white hover:text-white",
            )}
          >
            {t(lang, TAB_LABEL[k])}
            <span className={cn("rounded-full px-1.5 text-xs", tab === k ? "bg-white/20" : "bg-muted")}>{num(byTab[k].length, lang)}</span>
          </Link>
        ))}
      </nav>

      <form className={cn("mt-3 grid gap-2 rounded-lg border bg-card p-3", showYears ? "md:grid-cols-[1fr_200px_160px_auto]" : "md:grid-cols-[1fr_200px_auto]")}>
        {cat ? <input type="hidden" name="cat" value={cat} /> : null}
        {tab !== "upcoming" ? <input type="hidden" name="when" value={tab} /> : null}
        <Input name="q" defaultValue={sp.q ?? ""} placeholder={t(lang, "findPh")} />
        <NativeSelect name="place" defaultValue={place}>
          <option value="">{t(lang, "allPlaces")}</option>
          {Object.entries(d.places).map(([k, v]) => (
            <option key={k} value={k}>
              {L(v, lang)}
            </option>
          ))}
        </NativeSelect>
        {showYears ? (
          <NativeSelect name="year" defaultValue={year ?? ""} aria-label={t(lang, "wYear")}>
            <option value="">{t(lang, "anyYear")}</option>
            {pastYears.map((y) => (
              <option key={y} value={y}>
                {t(lang, "wYearOpt", { y, a: String(y - 57), b: String(y - 56).slice(2) })}
              </option>
            ))}
          </NativeSelect>
        ) : null}
        <Button>
          <Icon name="search" />
          {t(lang, "findBtn")}
        </Button>
      </form>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {["", ...CATEGORIES].map((c) => (
          <Link
            key={c || "all"}
            href={qs({ cat: c, show: "" })}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-sm font-semibold",
              cat === c && "border-secondary bg-secondary text-white",
            )}
          >
            {c ? <Icon name={c as EventItem["cat"]} /> : null}
            {c ? CAT_INFO[c as EventItem["cat"]][lang] : t(lang, "anyCat")}
          </Link>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <p aria-live="polite">
          {list.length > visible.length
            ? t(lang, "showingOf", { m: visible.length, n: list.length })
            : t(lang, list.length === 1 ? "evCountOne" : "evCount", { n: list.length })}
        </p>
        {filtered ? (
          <Link href={qs({ q: "", place: "", cat: "", year: "", show: "" })} className="font-semibold text-primary hover:underline">
            {t(lang, "clearFilters")}
          </Link>
        ) : null}
      </div>

      {groups.length ? (
        <div className="mt-4 space-y-8">
          {groups.map((g, gi) => (
            <section key={g.key} aria-labelledby={`g-${g.key}`}>
              <h2 id={`g-${g.key}`} className="mb-3 flex items-center gap-2 text-lg font-bold text-secondary">
                {g.key === "live" ? <span className="size-2 animate-pulse rounded-full bg-primary" /> : null}
                {g.label}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {g.items.map((e) => (
                  <EventCard key={e.id} e={e} lang={lang} org={orgs[e.organizerId]} places={d.places} />
                ))}
              </div>
              {gi === 0 && ads.length ? <AdSlot ads={ads} lang={lang} label={t(lang, "adLabel")} emptyTitle="" emptySub="" className="mt-6" /> : null}
            </section>
          ))}
          {list.length > visible.length ? (
            <div className="flex justify-center">
              <Link href={qs({ show: String(show + PAGE) })} scroll={false} className={buttonVariants({ variant: "outline" })}>
                {t(lang, "showMore")}
              </Link>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="mt-10 text-center text-muted-foreground">{t(lang, "noMatch")}</p>
      )}
    </div>
  );
}
