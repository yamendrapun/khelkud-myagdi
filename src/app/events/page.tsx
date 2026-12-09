import Link from "next/link";
import type { Metadata } from "next";
import { AdSlot } from "@/components/ad-slot";
import { EventCard } from "@/components/event-bits";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { getLang } from "@/lib/auth";
import { adToBs, statusOf, toMs, todayIso } from "@/lib/dates";
import { getData } from "@/lib/db";
import { CAT_INFO, L, t } from "@/lib/i18n";
import { activeAds, orgMap, publicBracket, sortByDate } from "@/lib/queries";
import { CATEGORIES, type EventItem } from "@/lib/types";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: t(await getLang(), "allTitle") };
}

type SP = Promise<{ q?: string; cat?: string; place?: string; when?: string }>;

export default async function EventsPage({ searchParams }: { searchParams: SP }) {
  const lang = await getLang();
  const sp = await searchParams;
  const d = await getData();
  const orgs = orgMap(d);
  const today = todayIso();
  const q = (sp.q ?? "").trim().toLowerCase();
  const cat = sp.cat ?? "";
  const place = sp.place ?? "";
  const when = sp.when ?? "upcoming";

  const sameMonth = (e: EventItem) => {
    if (lang === "ne") {
      const a = adToBs(toMs(e.start));
      const b = adToBs(toMs(today));
      return !!a && !!b && a.y === b.y && a.m === b.m;
    }
    return e.start.slice(0, 7) === today.slice(0, 7);
  };
  const hay = (e: EventItem) =>
    [e.title.en, e.title.ne, e.desc.en, e.desc.ne, orgs[e.organizerId]?.name.en, orgs[e.organizerId]?.name.ne, d.places[e.place]?.en, d.places[e.place]?.ne, CAT_INFO[e.cat].en, CAT_INFO[e.cat].ne, ...(publicBracket(e)?.teams.flatMap((x) => [x.en, x.ne]) ?? [])]
      .join(" ")
      .toLowerCase();

  let list = sortByDate(d.events).filter(
    (e) =>
      (!cat || e.cat === cat) &&
      (!place || e.place === place) &&
      (!q || hay(e).includes(q)) &&
      (when === "all" ||
        (when === "upcoming" && statusOf(e, today) !== "finished") ||
        (when === "past" && statusOf(e, today) === "finished") ||
        (when === "month" && sameMonth(e))),
  );
  if (when === "past") list = list.reverse();

  const ads = activeAds(d, "list");
  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ ...(q && { q: sp.q! }), ...(place && { place }), ...(when !== "upcoming" && { when }), ...(cat && { cat }), ...patch });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    const str = p.toString();
    return `/events${str ? "?" + str : ""}`;
  };

  return (
    <div className="container-page py-8">
      <h1 className="text-3xl font-extrabold text-secondary">{t(lang, "allTitle")}</h1>
      <p className="mt-1 text-muted-foreground">{t(lang, "allSub")}</p>

      <form className="mt-5 grid gap-2 rounded-lg border bg-card p-3 md:grid-cols-[1fr_200px_200px_auto]">
        {cat ? <input type="hidden" name="cat" value={cat} /> : null}
        <Input name="q" defaultValue={sp.q ?? ""} placeholder={t(lang, "findPh")} />
        <NativeSelect name="place" defaultValue={place}>
          <option value="">{t(lang, "allPlaces")}</option>
          {Object.entries(d.places).map(([k, v]) => (
            <option key={k} value={k}>
              {L(v, lang)}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect name="when" defaultValue={when}>
          <option value="upcoming">{t(lang, "wUpcoming")}</option>
          <option value="month">{t(lang, "wMonth")}</option>
          <option value="past">{t(lang, "wPast")}</option>
          <option value="all">{t(lang, "wAll")}</option>
        </NativeSelect>
        <Button>
          <Icon name="search" />
          {t(lang, "findBtn")}
        </Button>
      </form>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {["", ...CATEGORIES].map((c) => (
          <Link
            key={c || "all"}
            href={qs({ cat: c })}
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

      {list.length ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((e, i) => (
            <div key={e.id} className="contents">
              <EventCard e={e} lang={lang} org={orgs[e.organizerId]} places={d.places} />
              {i === 2 && ads.length ? (
                <AdSlot ads={ads} lang={lang} label={t(lang, "adLabel")} emptyTitle="" emptySub="" className="sm:col-span-2 lg:col-span-3" />
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-10 text-center text-muted-foreground">{t(lang, "noMatch")}</p>
      )}
    </div>
  );
}
