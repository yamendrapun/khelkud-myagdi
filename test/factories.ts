import type { Bracket, Data, EventItem, Text } from "@/lib/types";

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

/** Two organizers with one event each, one ad and one editor. */
export const makeData = (): Data => ({
  events: [makeEvent({ id: 1, organizerId: "org-a" }), makeEvent({ id: 2, organizerId: "org-b" })],
  organizers: [
    { id: "org-a", name: T("Org A"), phone: "9800000002", verified: true, createdAt: "" },
    { id: "org-b", name: T("Org B"), phone: "9800000003", verified: false, createdAt: "" },
  ],
  ads: [{ id: 1, biz: T("Shop"), tag: T(""), phone: "", link: "", places: ["home"], active: true, color: "#13204A", views: 0, clicks: 0 }],
  places: { beni: T("Beni") },
  staff: [{ phone: "9800000001", role: "editor", name: T("Ed"), addedAt: "" }],
  nextEventId: 3,
  nextAdId: 2,
});
