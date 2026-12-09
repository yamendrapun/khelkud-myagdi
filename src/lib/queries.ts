import "server-only";
import { getData } from "./db";
import { regDaysLeft, statusOf, todayIso } from "./dates";
import type { Ad, AdPlace, Bracket, Data, EventItem, Organizer, Session } from "./types";

/** Registration is still open, so the team list isn't final: visitors don't see the total teams or the tie sheet yet. */
export const regOpen = (e: EventItem, today = todayIso()) => (regDaysLeft(e, today) ?? -1) >= 0;

/**
 * The tie sheet as visitors may see it. Organizers see and edit the full one in the dashboard.
 * - Hidden completely while registration is open.
 * - Until the event has finished, the final's score and winner are left out (its date and time stay),
 *   so the champion isn't announced early.
 */
export function publicBracket(e: EventItem, today = todayIso()): Bracket | undefined {
  if (!e.bracket || regOpen(e, today)) return undefined;
  if (statusOf(e, today) === "finished") return e.bracket;
  const last = Math.round(Math.log2(e.bracket.slots.length)) - 1;
  const fin = e.bracket.res[last]?.[0];
  if (!fin || (fin.w === undefined && !fin.sets?.length && fin.sa === undefined)) return e.bracket;
  const b = structuredClone(e.bracket);
  b.res[last][0] = { date: fin.date, time: fin.time };
  return b;
}

/** True when the public tie sheet is leaving out a final that has already been played (or started). */
export const finalHidden = (e: EventItem, today = todayIso()) => !!e.bracket && publicBracket(e, today) !== e.bracket && !regOpen(e, today);

export const sortByDate = (list: EventItem[]) => [...list].sort((a, b) => a.start.localeCompare(b.start) || a.id - b.id);

export async function allEvents() {
  return sortByDate((await getData()).events);
}

export async function eventById(id: number) {
  return (await getData()).events.find((e) => e.id === id) ?? null;
}

export function orgMap(d: Data): Record<string, Organizer> {
  return Object.fromEntries(d.organizers.map((o) => [o.id, o]));
}

/** Live and upcoming events, soonest first. */
export function upcoming(list: EventItem[], today = todayIso()) {
  return sortByDate(list.filter((e) => statusOf(e, today) !== "finished"));
}

export function activeAds(d: Data, place: AdPlace): Ad[] {
  return d.ads.filter((a) => a.active && a.places.includes(place));
}

/** Events this session may manage. */
export function eventsFor(d: Data, s: Session) {
  return sortByDate(s.role === "admin" ? d.events : d.events.filter((e) => e.organizerId === s.orgId));
}

export const canManage = (s: Session | null, e: EventItem | null) =>
  !!s && !!e && (s.role === "admin" || e.organizerId === s.orgId);

/** The tournament to show first on the tie sheet: the most recently started live one, else the next one, else the latest. */
export function defaultTournament(list: EventItem[], today = todayIso()) {
  const withB = sortByDate(list.filter((e) => e.bracket));
  const live = withB.filter((e) => statusOf(e, today) === "live").sort((a, b) => b.start.localeCompare(a.start));
  return live[0] ?? withB.find((e) => statusOf(e, today) === "upcoming") ?? withB[withB.length - 1] ?? null;
}
