import Link from "next/link";
import type { Metadata } from "next";
import { BracketView, inPlay, setsStr, teamName, whenStr } from "@/components/bracket-view";
import { CatChip, StatusBadge } from "@/components/event-bits";
import { Icon } from "@/components/icon";
import { getLang, getSession } from "@/lib/auth";
import { resolveBracket, roundKey } from "@/lib/bracket";
import { dateMain, num, statusOf } from "@/lib/dates";
import { getData } from "@/lib/db";
import { L, t, type DictKey } from "@/lib/i18n";
import { can } from "@/lib/permissions";
import { defaultTournament, finalHidden, publicBracket, regOpen, sortByDate } from "@/lib/queries";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return { title: t(await getLang(), "tieTitle") };
}


export default async function TieSheetPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const lang = await getLang();
  const sp = await searchParams;
  const d = await getData();
  // Tie sheets stay hidden while registration is still open.
  const withB = sortByDate(d.events.filter((e) => publicBracket(e))).reverse();
  const asked = d.events.find((e) => e.id === Number(sp.e));
  const hiddenNote =
    asked?.bracket && asked.regDeadline && regOpen(asked) ? (
      <p className="mt-5 flex items-center gap-2 rounded-md border border-accent bg-accent/10 px-4 py-3 text-sm font-semibold">
        <Icon name="clock" />
        {L(asked.title, lang)}: {t(lang, "tsHiddenNote", { d: dateMain({ start: asked.regDeadline, end: asked.regDeadline }, lang) })}
      </p>
    ) : null;
  const sel = withB.find((e) => e.id === Number(sp.e)) ?? defaultTournament(withB);

  const b = sel ? publicBracket(sel) : undefined;
  if (!sel || !b) {
    return (
      <div className="container-page py-8">
        <h1 className="text-3xl font-extrabold text-secondary">{t(lang, "tieTitle")}</h1>
        {hiddenNote}
        <p className="mt-6 text-muted-foreground">{t(lang, "noTie")}</p>
      </div>
    );
  }

  const canEdit = can(await getSession(), "event:edit", sel);
  const R = resolveBracket(b);
  const all = R.rounds.flat().filter((m) => !m.bye);
  // In-play matches first, then matches still to be played.
  const fixtures = [...all.filter(inPlay), ...all.filter((m) => m.winner < 0 && !inPlay(m))].slice(0, 6);

  return (
    <div className="container-page py-8">
      <h1 className="text-3xl font-extrabold text-secondary">{t(lang, "tieTitle")}</h1>
      <p className="mt-1 text-muted-foreground">{t(lang, "tieSub")}</p>
      {hiddenNote}

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {withB.map((e) => (
          <Link
            key={e.id}
            href={`/tiesheet?e=${e.id}`}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm font-semibold",
              e.id === sel.id && "border-secondary bg-secondary text-white",
            )}
          >
            {statusOf(e) === "live" ? <span className="size-1.5 rounded-full bg-primary" /> : null}
            {L(e.title, lang)}
          </Link>
        ))}
      </div>

      <div className="mt-6 rounded-xl border bg-card p-4 md:p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <CatChip cat={sel.cat} lang={lang} />
              <StatusBadge e={sel} lang={lang} />
            </div>
            <h2 className="mt-1 text-2xl font-extrabold">{L(sel.title, lang)}</h2>
            <p className="text-sm text-muted-foreground">
              {dateMain(sel, lang)} · {L(d.places[sel.place], lang)} · {t(lang, "teamsN", { n: b.teams.length })}
              {b.bestOf ? ` · ${t(lang, "bestOfN", { n: b.bestOf })}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {canEdit ? (
              <Link href={`/dashboard/events/${sel.id}/tiesheet`} className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-sm font-semibold hover:bg-muted">
                <Icon name="bracket" />
                {t(lang, "tsEdit")}
              </Link>
            ) : null}
            <Link href={`/events/${sel.id}`} className="text-sm font-semibold text-primary hover:underline">
              {t(lang, "about")} →
            </Link>
          </div>
        </div>
        <BracketView b={b} lang={lang} />
        {finalHidden(sel) ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Icon name="trophy" />
            {t(lang, "tsFinalHidden")}
          </p>
        ) : null}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6">
        {fixtures.length ? (
          <section>
            <h3 className="mb-3 text-lg font-bold">{t(lang, "nextTitle")}</h3>
            <div className="grid gap-2">
              {fixtures.map((m) => (
                <div key={`${m.r}-${m.m}`} className={cn("grid gap-1 rounded-md border bg-card p-3", inPlay(m) && "border-primary")}>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>
                      {t(lang, roundKey(R.rounds[m.r].length) as DictKey)} · {t(lang, "matchNo", { n: m.no ?? 0 })}
                    </span>
                    <span className={cn(inPlay(m) && "font-bold text-primary")}>{inPlay(m) ? t(lang, "inPlay") : whenStr(m.res, lang)}</span>
                  </div>
                  <p className="font-semibold">
                    {m.a !== null && m.a >= 0 ? teamName(b, m.a, lang) : t(lang, "winnerOf", { n: m.fa ?? 0 })}
                    <span className="mx-2 text-muted-foreground">
                      {inPlay(m) ? `${num(m.res.sa ?? 0, lang)} – ${num(m.res.sb ?? 0, lang)}` : "v"}
                    </span>
                    {m.b !== null && m.b >= 0 ? teamName(b, m.b, lang) : t(lang, "winnerOf", { n: m.fb ?? 0 })}
                  </p>
                  {inPlay(m) ? <p className="text-xs text-muted-foreground">{setsStr(m.res, lang)}</p> : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
      <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
        <Icon name="clock" />
        {lang === "ne" ? "नतिजा आयोजकले खेल सकिनेबित्तिकै अद्यावधिक गर्नुहुन्छ।" : "Organizers update results as soon as each match ends."}
      </p>
    </div>
  );
}
