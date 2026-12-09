import type { Bracket, EventItem, Text } from "@/lib/types";

export const T = (s: string): Text => ({ ne: s, en: s });

/** A minimal event; override whatever the test cares about. */
export function makeEvent(over: Partial<EventItem> = {}): EventItem {
  return {
    id: 1,
    organizerId: "org-a",
    title: T("Test Cup"),
    cat: "football",
    place: "beni",
    start: "2026-12-10",
    end: "2026-12-12",
    time: "10:00",
    contact: "",
    entryFee: T(""),
    desc: T(""),
    sched: [],
    teams: 4,
    views: 0,
    createdAt: "2026-12-01T00:00:00.000Z",
    ...over,
  };
}

/** A finished 4-team knockout: A beats B, D beats C, D wins the final 2–1. */
export const playedBracket = (): Bracket => ({
  teams: ["A", "B", "C", "D"].map(T),
  slots: [0, 1, 2, 3],
  res: [
    [{ w: 0, sa: 1, sb: 0 }, { w: 1, sa: 0, sb: 2 }],
    [{ w: 1, sa: 1, sb: 2, date: "2026-12-12", time: "15:00" }],
  ],
});
