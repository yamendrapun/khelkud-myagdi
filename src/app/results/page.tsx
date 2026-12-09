import Link from "next/link";
import type { Metadata } from "next";
import { AdSlot } from "@/components/ad-slot";
import { setsStr, teamName } from "@/components/bracket-view";
import { CatChip } from "@/components/event-bits";
import { Icon } from "@/components/icon";
import { getLang } from "@/lib/auth";
import { awardRows } from "@/lib/awards";
import { resolveBracket, roundKey } from "@/lib/bracket";
import { dateMain, num, statusOf } from "@/lib/dates";
import { getData } from "@/lib/db";
import { L, t, type DictKey } from "@/lib/i18n";
import { activeAds, publicBracket, sortByDate } from "@/lib/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: t(await getLang(), "resTitle") };
}

/** Only the most recent results are listed here; older ones stay on each event's own page. */
const LATEST = 5;

export default async function ResultsPage() {
  const lang = await getLang();
  const d = await getData();
  // Winners are announced only after the event has finished, even if the final was played earlier.
  const done = sortByDate(d.events)
    .filter((e) => statusOf(e) === "finished")
    .filter((e) => (publicBracket(e) && resolveBracket(e.bracket!).champion >= 0) || awardRows(e).some((r) => r.who))
    // Newest first by the day each event ended, then keep the latest few.
    .sort((a, b) => (b.end || b.start).localeCompare(a.end || a.start) || b.id - a.id)
    .slice(0, LATEST);

  return (
    <div className="container-page py-8">
      <h1 className="text-3xl font-extrabold text-secondary">{t(lang, "resTitle")}</h1>
      <p className="mt-1 text-muted-foreground">
        {t(lang, "resSub", { n: LATEST })}{" "}
        <span className="text-sm">
          {t(lang, "resOlder")}{" "}
          <Link href="/events?when=past" className="font-semibold text-primary hover:underline">
            {t(lang, "resPastLink")} →
          </Link>
        </span>
      </p>

      <div className="mt-6 grid gap-6 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid content-start gap-4 md:grid-cols-2">
          {done.length === 0 ? <p className="text-muted-foreground">{t(lang, "noResults")}</p> : null}
          {done.map((e) => {
            const b = publicBracket(e);
            const R = b ? resolveBracket(b) : null;
            const awards = awardRows(e);
            const first = awards.find((r) => r.key === "first")?.who;
            const champ = R && b && R.champion >= 0 ? teamName(b, R.champion, lang) : L(first, lang);
            // Short card: the winner and the final only; everything else is on the event page.
            const shown = R ? (R.rounds.at(-1) ?? []).filter((m) => !m.bye) : [];
            return (
              <article key={e.id} className="overflow-hidden rounded-xl border bg-card">
                {champ ? (
                  <div className="flex items-center gap-3 bg-accent/15 p-4">
                    <Icon name="trophy" className="size-8 text-accent-foreground" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-muted-foreground">{t(lang, "winner")}</p>
                      <p className="truncate text-lg font-extrabold">{champ}</p>
                    </div>
                  </div>
                ) : null}
                <div className="grid gap-3 p-4">
                  <div>
                    <CatChip cat={e.cat} lang={lang} />
                    <Link href={`/events/${e.id}`} className="block font-bold hover:text-primary">
                      {L(e.title, lang)}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {dateMain(e, lang)} · {L(d.places[e.place], lang)}
                    </p>
                  </div>
                  {R && b
                    ? shown.map((m) => (
                        <div key={`${m.r}-${m.m}`} className="rounded-md bg-muted/60 p-2 text-sm">
                          <div className="flex items-center gap-2">
                            <span className={m.winner === m.a ? "flex-1 font-bold" : "flex-1"}>{teamName(b, m.a, lang)}</span>
                            <span className="font-bold">
                              {num(m.res.sa ?? "", lang)} – {num(m.res.sb ?? "", lang)}
                            </span>
                            <span className={m.winner === m.b ? "flex-1 text-right font-bold" : "flex-1 text-right"}>{teamName(b, m.b, lang)}</span>
                          </div>
                          <p className="mt-0.5 text-center text-[11px] text-muted-foreground">
                            {[t(lang, roundKey(R.rounds[m.r].length) as DictKey), setsStr(m.res, lang), m.res.note ? L(m.res.note, lang) : ""].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                      ))
                    : null}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
                    <Link href={`/events/${e.id}`} className="text-primary hover:underline">
                      {t(lang, "resAll")} →
                    </Link>
                    {b ? (
                      <Link href={`/tiesheet?e=${e.id}`} className="text-primary hover:underline">
                        {t(lang, "viewTie")} →
                      </Link>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <aside>
          <AdSlot ads={activeAds(d, "side")} lang={lang} compact label={t(lang, "adLabel")} emptyTitle={t(lang, "adHere")} emptySub={t(lang, "adHereSub")} />
        </aside>
      </div>
    </div>
  );
}
