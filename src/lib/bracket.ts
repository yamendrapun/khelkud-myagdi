import type { Bracket, Category, MatchResult } from "./types";

export type ResolvedMatch = {
  r: number;
  m: number;
  /** Team index, null = bye, -1 = not known yet. */
  a: number | null;
  b: number | null;
  /** Match numbers that feed this match (for "Winner of match 3"). */
  fa: number | null;
  fb: number | null;
  res: MatchResult;
  bye: boolean;
  winner: number;
  no: number | null;
};

export type Resolved = { rounds: ResolvedMatch[][]; champion: number; size: number };

/** Work out every round from the first-round slots and the saved results. */
export function resolveBracket(b: Bracket): Resolved {
  const size = b.slots.length;
  const R = Math.round(Math.log2(size));
  const rounds: ResolvedMatch[][] = [];
  let no = 0;
  let prev: ResolvedMatch[] = [];
  for (let r = 0; r < R; r++) {
    const cnt = size >> (r + 1);
    const arr: ResolvedMatch[] = [];
    for (let m = 0; m < cnt; m++) {
      let a: number | null;
      let bb: number | null;
      let fa: number | null = null;
      let fb: number | null = null;
      if (r === 0) {
        a = b.slots[2 * m];
        bb = b.slots[2 * m + 1];
      } else {
        const p1 = prev[2 * m];
        const p2 = prev[2 * m + 1];
        a = p1.winner;
        bb = p2.winner;
        fa = p1.no;
        fb = p2.no;
      }
      const res = b.res?.[r]?.[m] ?? {};
      const bye = r === 0 && (a === null || bb === null);
      let winner = -1;
      if (bye) winner = a === null ? (bb ?? -1) : a;
      else if (a !== null && bb !== null && a >= 0 && bb >= 0 && (res.w === 0 || res.w === 1)) winner = res.w === 0 ? a : bb;
      arr.push({ r, m, a, b: bb, fa, fb, res, bye, winner, no: bye ? null : ++no });
    }
    rounds.push(arr);
    prev = arr;
  }
  return { rounds, champion: R > 0 ? rounds[R - 1][0].winner : -1, size };
}

/** Make a first round with byes spread evenly. */
export function makeBracket(names: Bracket["teams"], shuffle: boolean): Bracket {
  const list = [...names];
  if (shuffle) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }
  const n = list.length;
  let size = 2;
  while (size < n) size *= 2;
  const half = size / 2;
  const opp = n - half;
  const slots: (number | null)[] = [];
  let ai = 0;
  let oi = 0;
  for (let i = 0; i < half; i++) {
    const want = Math.round(((i + 1) * opp) / half);
    slots.push(ai++);
    slots.push(oi < want ? half + oi++ : null);
  }
  return { teams: list, slots, res: [] };
}

export const roundKey = (matchesInRound: number) =>
  (({ 1: "rFinal", 2: "rSF", 4: "rQF", 8: "rR16" }) as Record<number, string>)[matchesInRound] ?? "rR32";

export const usesSets = (cat: Category) => cat === "volleyball";

export type SetCheck = { ok: true; sa: number; sb: number; w: 0 | 1 | undefined; done: boolean } | { ok: false; error: string };

/**
 * Check volleyball set scores.
 * Points per set are not fixed, because local tournaments use 25, 21 or 15.
 * error is a dictionary key from lib/i18n.ts.
 */
export function checkSets(sets: [number, number][], bestOf: 3 | 5): SetCheck {
  const need = Math.ceil(bestOf / 2);
  let sa = 0;
  let sb = 0;
  for (let i = 0; i < sets.length; i++) {
    const [x, y] = sets[i];
    if (sa === need || sb === need) return { ok: false, error: "tSetExtra" };
    if (x === y) return { ok: false, error: "tSetTie" };
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0) return { ok: false, error: "tSetGap" };
    if (x > y) sa++;
    else sb++;
  }
  const done = sa === need || sb === need;
  return { ok: true, sa, sb, w: done ? (sa > sb ? 0 : 1) : undefined, done };
}

/** Results that depend on a match are cleared when its winner changes. */
export function clearDownstream(b: Bracket, r: number, m: number) {
  let mm = m;
  for (let rr = r + 1; rr < b.res.length; rr++) {
    mm = Math.floor(mm / 2);
    const cur = b.res[rr]?.[mm];
    if (cur) b.res[rr][mm] = { date: cur.date, time: cur.time };
  }
}

/** Clear a first-round match's result (keeping its date and time) and every result that depended on it. */
function resetFirstRound(b: Bracket, m: number) {
  const cur = b.res[0]?.[m];
  if (cur) b.res[0][m] = { date: cur.date, time: cur.time };
  clearDownstream(b, 0, m);
}

/**
 * Replace the first-round draw (slot values are team indexes or null for a bye).
 * Matches whose pairing changed lose their results, along with the later results that depended on them.
 * Teams left out of the draw are removed. Returns an i18n error key, or null when applied.
 */
export function applyDraw(b: Bracket, slots: (number | null)[]): string | null {
  if (slots.length !== b.slots.length) return "forbidden";
  const used = new Set<number>();
  for (const s of slots) {
    if (s === null) continue;
    if (!Number.isInteger(s) || s < 0 || s >= b.teams.length) return "forbidden";
    if (used.has(s)) return "tDupTeam";
    used.add(s);
  }
  if (used.size < 2) return "tsMin";
  for (let m = 0; m < slots.length / 2; m++) if (slots[2 * m] === null && slots[2 * m + 1] === null) return "tDoubleBye";

  for (let m = 0; m < slots.length / 2; m++) {
    if (slots[2 * m] !== b.slots[2 * m] || slots[2 * m + 1] !== b.slots[2 * m + 1]) resetFirstRound(b, m);
  }
  const keep = b.teams.map((_, i) => i).filter((i) => used.has(i));
  const newIndex = new Map(keep.map((old, i) => [old, i]));
  b.teams = keep.map((i) => b.teams[i]);
  b.slots = slots.map((s) => (s === null ? null : newIndex.get(s)!));
  return null;
}
