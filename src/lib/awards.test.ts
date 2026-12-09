import { describe, expect, it } from "vitest";
import { makeEvent, playedBracket, T } from "../../test/factories";
import { awardKeys, awardRows } from "./awards";

const DURING = "2026-12-11";
const AFTER = "2026-12-13";

describe("awardKeys", () => {
  it("gives melas no awards", () => {
    expect(awardKeys("mela")).toEqual([]);
  });

  it("gives other events 1st/2nd/3rd", () => {
    expect(awardKeys("taro")).toEqual(["first", "second", "third"]);
    expect(awardKeys("dance")).toEqual(["first", "second", "third"]);
  });

  it("adds semi-finalists and sport-specific individual awards", () => {
    expect(awardKeys("football")).toEqual([
      "first", "second", "third", "semis",
      "bestPlayer", "topScorer", "bestGoalkeeper", "bestDefender", "bestMidfielder", "motm", "fairPlay",
    ]);
    expect(awardKeys("volleyball")).toEqual(["first", "second", "third", "semis", "bestSpiker", "bestSetter", "motm", "fairPlay"]);
  });
});

describe("awardRows", () => {
  const awards = [
    { key: "first" as const, prize: T("Rs 1,00,000"), who: T("Typed Champion") },
    { key: "second" as const, prize: T("Rs 50,000") },
    { key: "topScorer" as const, who: T("Player X") },
  ];

  it("shows only prizes until the event has finished", () => {
    const rows = awardRows(makeEvent({ awards, bracket: playedBracket() }), DURING);
    expect(rows).toEqual([
      { key: "first", prize: T("Rs 1,00,000"), who: undefined },
      { key: "second", prize: T("Rs 50,000"), who: undefined },
    ]);
  });

  it("shows winners once finished, taking missing ones from the tie sheet final", () => {
    const rows = awardRows(makeEvent({ awards, bracket: playedBracket() }), AFTER);
    expect(rows).toEqual([
      { key: "first", prize: T("Rs 1,00,000"), who: T("Typed Champion") }, // typed winner wins over the tie sheet
      { key: "second", prize: T("Rs 50,000"), who: T("A") }, // final loser
      { key: "topScorer", prize: undefined, who: T("Player X") },
    ]);
  });

  it("fills 1st and 2nd from the final when nothing is typed", () => {
    const rows = awardRows(makeEvent({ bracket: playedBracket() }), AFTER);
    expect(rows.map((r) => [r.key, r.who?.en])).toEqual([["first", "D"], ["second", "A"]]);
  });

  it("names both semi-final losers only when the event awards semi-finalists", () => {
    const e = makeEvent({ bracket: playedBracket() });
    expect(awardRows(e, AFTER).find((r) => r.key === "semis")).toBeUndefined();

    const withSemis = makeEvent({ bracket: playedBracket(), awards: [{ key: "semis", prize: T("Rs 10,000 each") }] });
    expect(awardRows(withSemis, AFTER).find((r) => r.key === "semis")?.who).toEqual(T("B, C"));
  });

  it("leaves winners empty while the final is undecided", () => {
    const b = playedBracket();
    b.res[1] = [{}];
    const rows = awardRows(makeEvent({ bracket: b, awards: [{ key: "first", prize: T("Trophy") }] }), AFTER);
    expect(rows).toEqual([{ key: "first", prize: T("Trophy"), who: undefined }]);
  });

  it("ignores awards an event type doesn't have", () => {
    const e = makeEvent({ cat: "taro", awards: [{ key: "bestSpiker", who: T("Nobody") }] });
    expect(awardRows(e, AFTER)).toEqual([]);
  });
});
