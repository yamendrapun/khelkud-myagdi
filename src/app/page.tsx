import Link from "next/link";
import { AdSlot } from "@/components/ad-slot";
import { EventBanner, EventCard, SectionHead, StatusBadge } from "@/components/event-bits";
import { Icon } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/select";
import { getLang } from "@/lib/auth";
import { adToBs, BS_NE, DOW_EN, DOW_NE, adStr, dateMain, fmtTime, num, toIso, toMs, todayIso, DAY } from "@/lib/dates";
import { getData } from "@/lib/db";
import { CAT_INFO, L, t } from "@/lib/i18n";
import { activeAds, orgMap, upcoming } from "@/lib/queries";
import { CATEGORIES } from "@/lib/types";

export default async function HomePage() {
  const lang = await getLang();
  const d = await getData();
  const orgs = orgMap(d);
  const today = todayIso();
  const weekEnd = toIso(toMs(today) + 7 * DAY);
  const soon = upcoming(d.events, today);
  const week = soon.filter((e) => e.start <= weekEnd);
  // Lead with what's on now, then the next event.
  const lead = soon[0];
  const next = soon.filter((e) => e.id !== lead?.id).slice(0, 6);

  const tms = toMs(today);
  const bs = adToBs(tms);
  const wd = new Date(tms).getUTCDay();
  const todayLine =
    lang === "ne"
      ? `${DOW_NE[wd]}, ${bs ? `${num(bs.y, lang)} ${BS_NE[bs.m]} ${num(bs.d, lang)} गते` : adStr(tms)}`
      : `${DOW_EN[wd]}, ${adStr(tms)}`;

  return (
    <>
      {/* Hero */}
      <section className="bg-secondary text-white">
        <div className="container-page grid grid-cols-1 gap-8 py-10 md:py-14 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm">
              <Icon name="calendar" className="text-accent" />
              {t(lang, "todayIs")}: {todayLine}
            </span>
            <h1 className="mt-4 text-3xl leading-tight font-extrabold md:text-5xl">{t(lang, "heroTitle")}</h1>
            <p className="mt-4 max-w-xl text-white/80 md:text-lg">{t(lang, "heroText")}</p>

            <form action="/events" className="mt-6 grid gap-2 rounded-lg bg-white p-2 text-foreground shadow-lg sm:grid-cols-[1fr_auto_auto]">
              <label className="flex items-center gap-2 px-2">
                <Icon name="search" className="text-muted-foreground" />
                <input name="q" placeholder={t(lang, "findPh")} className="h-10 w-full bg-transparent text-base outline-none" />
              </label>
              <NativeSelect name="cat" defaultValue="" className="border-0 bg-muted sm:w-40">
                <option value="">{t(lang, "anyCat")}</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CAT_INFO[c][lang]}
                  </option>
                ))}
              </NativeSelect>
              <button className={buttonVariants()}>{t(lang, "findBtn")}</button>
            </form>
          </div>

          {lead ? (
            <Link href={`/events/${lead.id}`} className="group overflow-hidden rounded-xl bg-white text-foreground shadow-xl">
              <div className="relative">
                <EventBanner e={lead} lang={lang} className="aspect-[2/1]" />
                <StatusBadge e={lead} lang={lang} className="absolute top-3 right-3" />
              </div>
              <div className="grid gap-1 p-5">
                <p className="text-xl font-extrabold group-hover:text-primary">{L(lead.title, lang)}</p>
                <p className="text-sm font-semibold">{dateMain(lead, lang)}</p>
                <p className="text-xs text-muted-foreground">
                  {fmtTime(lead.time, lang)} · {L(d.places[lead.place], lang)}
                </p>
              </div>
            </Link>
          ) : null}
        </div>
      </section>

      <div className="container-page grid grid-cols-1 gap-12 py-10">
        {/* This week */}
        <section>
          <SectionHead title={t(lang, "weekTitle")} sub={t(lang, "weekSub")} href="/calendar" linkLabel={t(lang, "navCal")} />
          {week.length ? (
            <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 scrollbar-none md:mx-0 md:grid md:grid-cols-3 md:px-0 lg:grid-cols-4">
              {week.map((e) => (
                <Link
                  key={e.id}
                  href={`/events/${e.id}`}
                  className="flex w-64 shrink-0 snap-start items-center gap-3 rounded-lg border bg-card p-3 hover:border-primary md:w-auto"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-md text-white" style={{ background: CAT_INFO[e.cat].color }}>
                    <Icon name={e.cat} className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{L(e.title, lang)}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {dateMain(e, lang)} · {L(d.places[e.place], lang)}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">{t(lang, "noWeek")}</p>
          )}
        </section>

        <AdSlot ads={activeAds(d, "home")} lang={lang} label={t(lang, "adLabel")} emptyTitle={t(lang, "adHere")} emptySub={t(lang, "adHereSub")} />

        {/* Categories */}
        <section>
          <SectionHead title={t(lang, "byTypeTitle")} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {CATEGORIES.map((c) => {
              const n = soon.filter((e) => e.cat === c).length;
              return (
                <Link key={c} href={`/events?cat=${c}`} className="grid gap-2 rounded-lg border bg-card p-4 hover:border-primary">
                  <span className="grid size-10 place-items-center rounded-md" style={{ background: `${CAT_INFO[c].color}18`, color: CAT_INFO[c].color }}>
                    <Icon name={c} className="size-5" />
                  </span>
                  <span className="font-bold">{CAT_INFO[c][lang]}</span>
                  <span className="text-xs text-muted-foreground">{t(lang, "catCount", { n })}</span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Upcoming */}
        <section>
          <SectionHead title={t(lang, "nextTitle")} href="/events" linkLabel={t(lang, "seeAll")} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {next.map((e) => (
              <EventCard key={e.id} e={e} lang={lang} org={orgs[e.organizerId]} places={d.places} />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
