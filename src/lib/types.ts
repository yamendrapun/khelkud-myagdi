export type Lang = "ne" | "en";

/** A piece of text in both languages. */
export type Text = { en: string; ne: string };

export type Category = "mela" | "football" | "volleyball" | "taro" | "dance" | "cultural";
export const CATEGORIES: Category[] = ["mela", "football", "volleyball", "taro", "dance", "cultural"];

export type MatchResult = {
  /** Score of side A / side B (goals, sets won, or points). */
  sa?: number;
  sb?: number;
  /** Winner: 0 = side A, 1 = side B. */
  w?: 0 | 1;
  /** Volleyball set scores, e.g. [[25,22],[23,25],[15,11]]. */
  sets?: [number, number][];
  date?: string;
  time?: string;
  note?: Text;
  /** Man of the match (player name, optionally with team). */
  motm?: Text;
};

export type Bracket = {
  teams: Text[];
  /** First-round positions; each value is a team index, or null for a bye. */
  slots: (number | null)[];
  /** res[round][match] */
  res: MatchResult[][];
  /** Volleyball only: best of 3 or best of 5 sets. */
  bestOf?: 3 | 5;
};

/** Prize places and individual awards. Which ones an event offers depends on its category (see lib/awards.ts). */
export type AwardKey =
  | "first"
  | "second"
  | "third"
  /** Each team knocked out in the semi-finals (shared 3rd place). */
  | "semis"
  | "bestPlayer"
  | "topScorer"
  | "bestDefender"
  | "bestGoalkeeper"
  | "bestMidfielder"
  | "motm"
  /** Disciplined team / fair play. */
  | "fairPlay"
  | "bestSpiker"
  | "bestSetter";
export type Award = {
  key: AwardKey;
  /** What is given, e.g. "Rs 50,000 + trophy". */
  prize?: Text;
  /** Who won it: a team or a player. Filled in after the event. */
  who?: Text;
};

/** Who each team registers: players on the field (e.g. 7 for 7-a-side), squad size and team managers. */
export type Squad = { side?: number; players: number; managers: number };

export type Contact = { role: Text; phone: string };

export type EventItem = {
  id: number;
  organizerId: string;
  title: Text;
  cat: Category;
  place: string;
  start: string; // YYYY-MM-DD (AD)
  end: string;
  /** Last date to register (YYYY-MM-DD, AD), on or before `start`. */
  regDeadline?: string;
  /** Optional closing time on that date (HH:MM). */
  regDeadlineTime?: string;
  time: string; // HH:MM
  contact: string;
  /** Entry or registration fee, e.g. "Free entry" or "Rs 3,000 per team". Prizes live in `awards`. */
  entryFee: Text;
  desc: Text;
  sched: Text[];
  /** Total teams (or entrants) in the event. A new tie sheet is generated for this many teams. */
  teams: number;
  bannerUrl?: string;
  sponsors?: Text[];
  bracket?: Bracket;
  awards?: Award[];
  /** Team sports only. */
  squad?: Squad;
  /** Competition rules, one per item. */
  rules?: Text[];
  /** Extra contacts with their role, e.g. Secretary, Game coordinator. */
  contacts?: Contact[];
  views: number;
  createdAt: string;
};

export type Organizer = {
  id: string;
  name: Text;
  phone: string;
  verified: boolean;
  createdAt: string;
};

/** A site staff member added by an admin in the Team tab. Owners (ADMIN_PHONES) are not listed here. */
export type StaffMember = { phone: string; role: "admin" | "editor"; name: Text; addedAt: string };

export type AdPlace = "home" | "list" | "side";
export const AD_PLACES: AdPlace[] = ["home", "list", "side"];

export type Ad = {
  id: number;
  biz: Text;
  tag: Text;
  phone: string;
  link: string;
  places: AdPlace[];
  active: boolean;
  color: string;
  views: number;
  clicks: number;
};

export type Data = {
  events: EventItem[];
  organizers: Organizer[];
  ads: Ad[];
  places: Record<string, Text>;
  /** Admins and editors added in the dashboard. Missing in data saved before the Team tab existed. */
  staff?: StaffMember[];
  /** Session version per phone number; raising it logs that person out on every device (see lib/jwt.ts). */
  sessionVersions?: Record<string, number>;
  nextEventId: number;
  nextAdId: number;
};

/**
 * Who is logged in. Admins run the whole site; editors help manage events and organizers;
 * organizers manage only their own events. See lib/permissions.ts for exactly what each can do.
 */
export type Session =
  | { role: "admin"; phone: string }
  | { role: "editor"; phone: string }
  | { role: "org"; phone: string; orgId: string };

export type Role = Session["role"];

export type EventStatus = "live" | "upcoming" | "finished";
