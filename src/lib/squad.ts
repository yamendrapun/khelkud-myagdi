import { regDaysLeft } from "./dates";
import { t } from "./i18n";
import type { Category, EventItem, Lang, Squad } from "./types";

/** Sports played by teams with a registered squad (players + managers). */
export const isTeamSport = (cat: Category) => cat === "football" || cat === "volleyball";

/** e.g. "7-a-side · 10 players + 1 manager per team". Empty when nothing is set. */
export function squadStr(s: Squad | undefined, lang: Lang): string {
  if (!s || (!s.side && !s.players)) return "";
  const parts: string[] = [];
  if (s.side) parts.push(t(lang, "sqSide", { n: s.side }));
  if (s.players) parts.push(t(lang, !s.managers ? "sqPlayers" : s.managers === 1 ? "sqPlayersMgr" : "sqPlayersMgrs", { p: s.players, m: s.managers }));
  return parts.join(" · ");
}

/** "3 days left", "Last day today" or "Registration closed"; empty when there is no deadline. */
export function regLeftStr(e: Pick<EventItem, "regDeadline">, lang: Lang): string {
  const n = regDaysLeft(e);
  if (n === null) return "";
  return n < 0 ? t(lang, "regClosed") : n === 0 ? t(lang, "regToday") : t(lang, n === 1 ? "regLeft1" : "regLeft", { n });
}
