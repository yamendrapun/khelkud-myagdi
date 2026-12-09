import { describe, expect, it } from "vitest";
import { applyDraw, checkSets, clearDownstream, makeBracket, resolveBracket, roundKey } from "./bracket";
import type { Bracket, Text } from "./types";

const T = (s: string): Text => ({ ne: s, en: s });
const teams = (...names: string[]) => names.map(T);

/** A 4-team bracket: A v B, C v D. */
const four = (res: Bracket["res"] = []): Bracket => ({ teams: teams("A", "B", "C", "D"), slots: [0, 1, 2, 3], res });

/** An 8-team bracket with every result filled in (side A always wins). */
function eightPlayed(): Bracket {
  const won = (date: string) => ({ w: 0 as const, sa: 2, sb: 1, date, time: "10:00" });
  return {
    teams: teams("A", "B", "C", "D", "E", "F", "G", "H"),
    slots: [0, 1, 2, 3, 4, 5, 6, 7],
    res: [
      [won("2026-01-01"), won("2026-01-01"), won("2026-01-01"), won("2026-01-01")],
      [won("2026-01-02"), won("2026-01-02")],
      [won("2026-01-03")],
    ],
  };
}

describe("resolveBracket", () => {
  it("lays out every round and numbers the matches", () => {
    const r = resolveBracket(four());
    expect(r.size).toBe(4);
    expect(r.rounds.map((x) => x.length)).toEqual([2, 1]);
    expect(r.rounds[0].map((m) => m.no)).toEqual([1, 2]);
    expect(r.rounds[1][0]).toMatchObject({ no: 3, a: -1, b: -1, fa: 1, fb: 2, winner: -1 });
    expect(r.champion).toBe(-1);
  });

  it("moves winners on and finds the champion", () => {
    const r = resolveBracket(four([[{ w: 0 }, { w: 1 }], [{ w: 1 }]]));
    expect(r.rounds[1][0]).toMatchObject({ a: 0, b: 3, winner: 3 });
    expect(r.champion).toBe(3);
  });

  it("sends a team with a bye straight through, without a match number", () => {
    const r = resolveBracket({ teams: teams("A", "B", "C"), slots: [0, null, 1, 2], res: [] });
    expect(r.rounds[0][0]).toMatchObject({ bye: true, winner: 0, no: null });
    expect(r.rounds[0][1]).toMatchObject({ bye: false, no: 1 });
    expect(r.rounds[1][0]).toMatchObject({ a: 0, b: -1, fa: null, fb: 1 });
  });

  it("ignores a result for a match whose teams aren't known yet", () => {
    const r = resolveBracket(four([[], [{ w: 0 }]]));
    expect(r.rounds[1][0].winner).toBe(-1);
    expect(r.champion).toBe(-1);
  });
});

describe("makeBracket", () => {
  it.each([2, 3, 5, 8, 13, 25, 32])("builds a valid first round for %i teams", (n) => {
    const names = Array.from({ length: n }, (_, i) => T(`Team ${i + 1}`));
    const b = makeBracket(names, false);
    const size = b.slots.length;

    expect(Math.log2(size) % 1).toBe(0); // a power of two
    expect(size).toBeGreaterThanOrEqual(n);
    expect(size / 2).toBeLessThan(Math.max(n, 2)); // the smallest that fits
    // Every team appears exactly once, and byes fill the rest.
    expect(b.slots.filter((s) => s !== null).sort((x, y) => x! - y!)).toEqual([...Array(n).keys()]);
    expect(b.slots.filter((s) => s === null)).toHaveLength(size - n);
    // No match has two byes.
    for (let m = 0; m < size / 2; m++) expect(b.slots[2 * m] === null && b.slots[2 * m + 1] === null).toBe(false);
  });

  it("keeps the given order unless asked to shuffle", () => {
    const names = teams("A", "B", "C", "D");
    expect(makeBracket(names, false).teams).toEqual(names);
    const shuffled = makeBracket(names, true).teams;
    expect([...shuffled].sort((x, y) => x.en.localeCompare(y.en))).toEqual(names);
  });
});

describe("roundKey", () => {
  it("names rounds by how many matches they have", () => {
    expect([1, 2, 4, 8, 16].map(roundKey)).toEqual(["rFinal", "rSF", "rQF", "rR16", "rR32"]);
  });
});

describe("checkSets", () => {
  it("decides a best-of-3 match after two sets won", () => {
    expect(checkSets([[25, 20], [25, 22]], 3)).toEqual({ ok: true, sa: 2, sb: 0, w: 0, done: true });
  });

  it("leaves a match open while nobody has enough sets", () => {
    expect(checkSets([[25, 20], [20, 25]], 3)).toEqual({ ok: true, sa: 1, sb: 1, w: undefined, done: false });
    expect(checkSets([[25, 20], [25, 22]], 5)).toMatchObject({ done: false });
  });

  it("decides a best-of-5 match for side B", () => {
    expect(checkSets([[20, 25], [25, 23], [19, 25], [21, 25]], 5)).toMatchObject({ sa: 1, sb: 3, w: 1, done: true });
  });

  it("accepts any points per set (15, 21 or 25)", () => {
    expect(checkSets([[15, 10], [15, 13]], 3)).toMatchObject({ ok: true, done: true });
  });

  it.each([
    ["a set after the match is decided", [[25, 20], [25, 20], [25, 20]], "tSetExtra"],
    ["a tied set", [[25, 25]], "tSetTie"],
    ["negative points", [[-1, 25]], "tSetGap"],
    ["fractional points", [[25.5, 20]], "tSetGap"],
  ] as const)("rejects %s", (_, sets, error) => {
    expect(checkSets(sets as unknown as [number, number][], 3)).toEqual({ ok: false, error });
  });
});

describe("clearDownstream", () => {
  it("clears every later result fed by the match, keeping dates and times", () => {
    const b = eightPlayed();
    clearDownstream(b, 0, 2); // first-round match 3 feeds semi 2, then the final

    expect(b.res[1][1]).toEqual({ date: "2026-01-02", time: "10:00" });
    expect(b.res[2][0]).toEqual({ date: "2026-01-03", time: "10:00" });
    // The other semi-final isn't affected.
    expect(b.res[1][0]).toMatchObject({ w: 0 });
    // Nor is the match itself (the caller decides what to do with it).
    expect(b.res[0][2]).toMatchObject({ w: 0 });
  });
});

describe("applyDraw", () => {
  it.each([
    ["the wrong number of slots", [0, 1, 2], "forbidden"],
    ["an unknown team", [0, 1, 2, 9], "forbidden"],
    ["a team used twice", [0, 1, 1, 2], "tDupTeam"],
    ["fewer than two teams", [0, null, null, null], "tsMin"],
    ["a match with two byes", [0, 1, null, null], "tDoubleBye"],
  ] as const)("rejects %s and leaves the bracket alone", (_, slots, error) => {
    const b = four([[{ w: 0 }, { w: 1 }]]);
    const before = structuredClone(b);
    expect(applyDraw(b, [...slots])).toBe(error);
    expect(b).toEqual(before);
  });

  it("clears results only for pairings that changed", () => {
    const b = eightPlayed();
    // Swap teams within match 4 (G v H becomes H v G); matches 1–3 keep their pairings.
    expect(applyDraw(b, [0, 1, 2, 3, 4, 5, 7, 6])).toBeNull();

    expect(b.res[0][3]).toEqual({ date: "2026-01-01", time: "10:00" });
    expect(b.res[1][1]).toEqual({ date: "2026-01-02", time: "10:00" });
    expect(b.res[2][0]).toEqual({ date: "2026-01-03", time: "10:00" });
    expect(b.res[0][0]).toMatchObject({ w: 0 });
    expect(b.res[1][0]).toMatchObject({ w: 0 });
  });

  it("removes teams left out of the draw and renumbers the rest", () => {
    const b = four();
    expect(applyDraw(b, [0, 1, 3, null])).toBeNull(); // C is dropped
    expect(b.teams.map((x) => x.en)).toEqual(["A", "B", "D"]);
    expect(b.slots).toEqual([0, 1, 2, null]);
  });
});
