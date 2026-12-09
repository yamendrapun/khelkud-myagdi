import { resolveBracket, roundKey, type ResolvedMatch } from "@/lib/bracket";
import { fmtTime, num, shortDate } from "@/lib/dates";
import { L, t, type DictKey } from "@/lib/i18n";
import type { Bracket, Lang } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export const setsStr = (b: { sets?: [number, number][] }, lang: Lang) =>
  b.sets?.length ? b.sets.map(([a, c]) => `${num(a, lang)}–${num(c, lang)}`).join(", ") : "";

export const teamName = (b: Bracket, i: number | null, lang: Lang) => (i !== null && i >= 0 ? L(b.teams[i], lang) : "");

export function whenStr(res: { date?: string; time?: string }, lang: Lang) {
  if (!res.date) return t(lang, "dateTbd");
  return `${shortDate(res.date, lang)}${res.time ? " · " + fmtTime(res.time, lang).replace(" बजे", "") : ""}`;
}

/** In play: some sets entered but no winner yet. */
export const inPlay = (mt: ResolvedMatch) => !mt.bye && mt.winner < 0 && !!mt.res.sets?.length;

function MatchCard({ b, mt, lang }: { b: Bracket; mt: ResolvedMatch; lang: Lang }) {
  const played = !mt.bye && mt.winner >= 0;
  const live = inPlay(mt);
  const row = (idx: number | null, feed: number | null, sc: number | undefined) => {
    if (idx === null) return <div className="px-3 py-2 text-sm text-muted-foreground italic">{t(lang, "bye")}</div>;
    if (idx === -1)
      return <div className="px-3 py-2 text-sm text-muted-foreground italic">{feed ? t(lang, "winnerOf", { n: feed }) : "—"}</div>;
    const win = mt.bye || (played && mt.winner === idx);
    const lose = played && mt.winner !== idx;
    return (
      <div className={cn("flex items-center justify-between gap-2 px-3 py-2 text-sm", win && "font-bold", lose && "text-muted-foreground")}>
        <span className="truncate" title={teamName(b, idx, lang)}>
          {teamName(b, idx, lang)}
        </span>
        {sc !== undefined ? (
          <span className={cn("grid min-w-6 place-items-center rounded px-1 text-xs font-bold", win ? "bg-secondary text-white" : "bg-muted")}>{num(sc, lang)}</span>
        ) : null}
      </div>
    );
  };

  if (mt.bye) {
    const team = mt.a === null ? mt.b : mt.a;
    return (
      <div className="w-56 rounded-md border border-dashed bg-card/60">
        {row(team, null, undefined)}
        <div className="border-t border-dashed px-3 py-1 text-[11px] text-muted-foreground">{t(lang, "byeAdv")}</div>
      </div>
    );
  }
  return (
    <div className={cn("w-56 overflow-hidden rounded-md border bg-card shadow-xs", live && "border-primary ring-1 ring-primary/30")}>
      <div className="flex items-center justify-between bg-muted/60 px-3 py-1 text-[11px] font-semibold text-muted-foreground">
        <span>{t(lang, "matchNo", { n: mt.no ?? 0 })}</span>
        {live ? (
          <span className="inline-flex items-center gap-1 text-primary">
            <span className="size-1.5 animate-pulse rounded-full bg-primary" />
            {t(lang, "inPlay")}
          </span>
        ) : (
          <span>{whenStr(mt.res, lang)}</span>
        )}
      </div>
      <div className="divide-y">
        {row(mt.a, mt.fa, mt.res.sa)}
        {row(mt.b, mt.fb, mt.res.sb)}
      </div>
      {mt.res.sets?.length || mt.res.note ? (
        <div className="border-t px-3 py-1 text-[11px] text-muted-foreground">
          {[setsStr(mt.res, lang), mt.res.note ? L(mt.res.note, lang) : ""].filter(Boolean).join(" · ")}
        </div>
      ) : null}
      {mt.res.motm ? (
        <div className="flex items-center gap-1 border-t px-3 py-1 text-[11px]" title={t(lang, "motmShort")}>
          <Icon name="award" className="size-3 text-accent-foreground" />
          <span className="truncate">
            <span className="text-muted-foreground">{t(lang, "motmShort")}:</span> <span className="font-semibold">{L(mt.res.motm, lang)}</span>
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function BracketView({ b, lang }: { b: Bracket; lang: Lang }) {
  const R = resolveBracket(b);
  return (
    <div>
      <p className="mb-2 text-center text-xs text-muted-foreground md:hidden">{t(lang, "scrollHint")}</p>
      <div className="overflow-x-auto pb-4">
        <div className="flex min-w-max gap-6">
          {R.rounds.map((round, r) => (
            <div key={r} className="flex flex-col">
              <p className="mb-3 text-center text-xs font-bold tracking-wide text-muted-foreground uppercase">
                {t(lang, roundKey(round.length) as DictKey)}
              </p>
              <div className="flex flex-1 flex-col justify-around gap-3">
                {round.map((mt) => (
                  <MatchCard key={mt.m} b={b} mt={mt} lang={lang} />
                ))}
              </div>
            </div>
          ))}
          <div className="flex flex-col">
            <p className="mb-3 text-center text-xs font-bold tracking-wide text-muted-foreground uppercase">{t(lang, "champion")}</p>
            <div className="flex flex-1 items-center">
              <div className={cn("grid w-48 place-items-center gap-2 rounded-lg border p-4 text-center", R.champion >= 0 ? "border-accent bg-accent/15" : "bg-card")}>
                <Icon name="trophy" className={cn("size-8", R.champion >= 0 ? "text-accent-foreground" : "text-muted-foreground")} />
                <p className="font-extrabold">{R.champion >= 0 ? teamName(b, R.champion, lang) : t(lang, "champTbd")}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
