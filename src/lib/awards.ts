import { resolveBracket } from "./bracket";
import { statusOf, todayIso } from "./dates";
import type { AwardKey, Category, EventItem, Text } from "./types";

export const PLACE_KEYS: AwardKey[] = ["first", "second", "third", "semis"];

const INDIVIDUAL: Partial<Record<Category, AwardKey[]>> = {
  football: ["bestPlayer", "topScorer", "bestGoalkeeper", "bestDefender", "bestMidfielder", "motm", "fairPlay"],
  volleyball: ["bestSpiker", "bestSetter", "motm", "fairPlay"],
};

/**
 * The prizes and awards an event of this category can have, in display order. Melas have none.
 * Knockout sports offer both "3rd" and "semi-finalists (each)"; organizers fill in whichever their event uses.
 */
export const awardKeys = (cat: Category): AwardKey[] =>
  cat === "mela" ? [] : [...(INDIVIDUAL[cat] ? PLACE_KEYS : PLACE_KEYS.filter((k) => k !== "semis")), ...(INDIVIDUAL[cat] ?? [])];

export const isPlace = (k: AwardKey) => PLACE_KEYS.includes(k);

export type AwardRow = { key: AwardKey; prize?: Text; who?: Text };

/** Champion and runner-up from the tie sheet final, once it has been decided. */
function finalists(e: EventItem): [Text, Text] | null {
  if (!e.bracket) return null;
  const final = resolveBracket(e.bracket).rounds.at(-1)?.[0];
  if (!final || final.winner < 0 || final.a === null || final.b === null || final.a < 0 || final.b < 0) return null;
  const loser = final.winner === final.a ? final.b : final.a;
  return [e.bracket.teams[final.winner], e.bracket.teams[loser]];
}

/** Both teams knocked out in the semi-finals, as one name ("A, B"), once both semis are decided. */
function semiLosers(e: EventItem): Text | null {
  if (!e.bracket) return null;
  const rounds = resolveBracket(e.bracket).rounds;
  const semis = rounds.length >= 2 ? rounds[rounds.length - 2] : [];
  const losers = semis.map((m) => (m.winner < 0 || m.a === null || m.b === null ? null : m.winner === m.a ? m.b : m.a));
  if (losers.length !== 2 || losers.some((x) => x === null || x < 0)) return null;
  const [x, y] = losers.map((i) => e.bracket!.teams[i!]);
  return { ne: `${x.ne}, ${y.ne}`, en: `${x.en}, ${y.en}` };
}

/**
 * The awards to show visitors: only those with a prize or a winner.
 * Winners stay hidden until the event has finished (only prizes show before then).
 * If 1st or 2nd (or semi-finalists, when that award is set) have no winner typed in, they are taken from the tie sheet.
 */
export function awardRows(e: EventItem, today = todayIso()): AwardRow[] {
  const finished = statusOf(e, today) === "finished";
  const given = new Map((e.awards ?? []).map((a) => [a.key, a]));
  const fin = finished ? finalists(e) : null;
  // Semi-finalists are filled in from the tie sheet only when the event actually awards them.
  const semis = finished && given.has("semis") ? semiLosers(e) : null;
  return awardKeys(e.cat)
    .map((key) => {
      const a = given.get(key);
      const auto = key === "first" ? fin?.[0] : key === "second" ? fin?.[1] : key === "semis" ? semis ?? undefined : undefined;
      const who = !finished ? undefined : (a?.who ?? auto);
      return { key, prize: a?.prize, who };
    })
    .filter((r) => r.prize || r.who);
}
