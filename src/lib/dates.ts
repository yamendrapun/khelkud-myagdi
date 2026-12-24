import type { EventItem, EventStatus, Lang } from "./types";

/* ---------------- Bikram Sambat ----------------
 * Month lengths checked against the published 2082 and 2083 patro, and for 2084 against Hamro Patro
 * (Baisakh 1 = 14 Apr 2025 and 14 Apr 2026; Mangsir 1, 2083 = 17 Nov 2026; Magh 1, 2083 = 15 Jan 2027;
 * Baisakh 1, 2084 = 14 Apr 2027). Check 2084 again once the official patro is out.
 * Add each new year here before Baisakh starts. Dates outside the table fall back to AD.
 */
export const BS_YEARS: Record<number, { start: string; m: number[] }> = {
  2082: { start: "2025-04-14", m: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30] },
  2083: { start: "2026-04-14", m: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30] },
  2084: { start: "2027-04-14", m: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30] },
};

export const BS_NE = ["बैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज", "कात्तिक", "मंसिर", "पुस", "माघ", "फागुन", "चैत"];
export const BS_EN = ["Baisakh", "Jestha", "Asar", "Shrawan", "Bhadra", "Asoj", "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"];
export const MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MON_EN_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const DOW_NE = ["आइतबार", "सोमबार", "मंगलबार", "बुधबार", "बिहिबार", "शुक्रबार", "शनिबार"];
export const DOW_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const DOW_SHORT_NE = ["आइत", "सोम", "मंगल", "बुध", "बिहि", "शुक्र", "शनि"];
export const DOW_SHORT_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const DAY = 864e5;
export const toMs = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
export const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** A real calendar date written as YYYY-MM-DD (so not 2026-02-30). */
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number(s.slice(5, 7)) <= 12 && Number(s.slice(8)) <= 31 && toIso(toMs(s)) === s;
/** A real time written as HH:MM (24-hour). */
export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Today's date in Nepal (UTC+5:45), as YYYY-MM-DD. */
export function todayIso(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(now);
}

export type BsDate = { y: number; m: number; d: number };

export function adToBs(ms: number): BsDate | null {
  for (const ys of Object.keys(BS_YEARS)) {
    const y = Number(ys);
    let cur = toMs(BS_YEARS[y].start);
    for (let m = 0; m < 12; m++) {
      const len = BS_YEARS[y].m[m];
      if (ms >= cur && ms < cur + len * DAY) return { y, m, d: Math.round((ms - cur) / DAY) + 1 };
      cur += len * DAY;
    }
  }
  return null;
}

/**
 * The BS year a date falls in. Uses the month table when it covers the date; otherwise estimates
 * from the AD date (Baisakh 1 falls on 13 or 14 April), which can be one day off at the new year.
 */
export function bsYearOf(iso: string): number {
  const b = adToBs(toMs(iso));
  if (b) return b.y;
  const y = Number(iso.slice(0, 4));
  return iso.slice(5) >= "04-14" ? y + 57 : y + 56;
}

export function bsMonthStart(y: number, m: number): number {
  let cur = toMs(BS_YEARS[y].start);
  for (let i = 0; i < m; i++) cur += BS_YEARS[y].m[i] * DAY;
  return cur;
}

/* ---------------- Numbers ---------------- */
const NE_DIGITS = "०१२३४५६७८९";
export const num = (v: string | number, lang: Lang) =>
  lang === "ne" ? String(v).replace(/[0-9]/g, (d) => NE_DIGITS[Number(d)]) : String(v);

/** Indian/Nepali grouping: 1,00,000 */
export const money = (n: number, lang: Lang) => num(n.toLocaleString("en-IN"), lang);

/* ---------------- Formatting ---------------- */
export const adStr = (ms: number) => {
  const x = new Date(ms);
  return `${x.getUTCDate()} ${MON_EN[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
};

export function bsStr(ms: number, lang: Lang, withYear = true): string {
  const b = adToBs(ms);
  if (!b) return "";
  return lang === "ne"
    ? `${withYear ? num(b.y, lang) + " " : ""}${BS_NE[b.m]} ${num(b.d, lang)} गते`
    : `${BS_EN[b.m]} ${b.d}${withYear ? ", " + b.y : ""}`;
}

/** Main date line: BS in Nepali, AD in English. */
export function dateMain(e: Pick<EventItem, "start" | "end">, lang: Lang): string {
  const s = toMs(e.start);
  const en = toMs(e.end || e.start);
  if (lang === "ne") {
    const a = adToBs(s);
    const b = adToBs(en);
    if (!a) return adStr(s);
    if (s === en) return bsStr(s, lang);
    if (b && a.y === b.y && a.m === b.m) return `${num(a.y, lang)} ${BS_NE[a.m]} ${num(a.d, lang)}–${num(b.d, lang)} गते`;
    return `${bsStr(s, lang)} – ${b ? bsStr(en, lang, false) : adStr(en)}`;
  }
  return s === en ? adStr(s) : `${adStr(s)} – ${adStr(en)}`;
}

export function shortDate(d: string | undefined, lang: Lang): string {
  if (!d) return "";
  const ms = toMs(d);
  if (lang === "ne") {
    const x = adToBs(ms);
    if (x) return `${BS_NE[x.m]} ${num(x.d, lang)}`;
  }
  const x = new Date(ms);
  return `${x.getUTCDate()} ${MON_EN[x.getUTCMonth()]}`;
}

export function fmtTime(hm: string | undefined, lang: Lang): string {
  if (!hm) return "";
  const [h, m] = hm.split(":").map(Number);
  const mm = String(m).padStart(2, "0");
  if (lang === "en") return `${h % 12 || 12}:${mm} ${h >= 12 ? "PM" : "AM"}`;
  const part = h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "बेलुका" : "राति";
  return `${part} ${num(h % 12 || 12, lang)}:${num(mm, lang)} बजे`;
}

export function statusOf(e: Pick<EventItem, "start" | "end">, today = todayIso()): EventStatus {
  if (e.start <= today && (e.end || e.start) >= today) return "live";
  return e.start > today ? "upcoming" : "finished";
}

/** Days left to register (0 = last day today, negative = closed), or null when there is no deadline. */
export const regDaysLeft = (e: Pick<EventItem, "regDeadline">, today = todayIso()) => (e.regDeadline ? daysUntil(e.regDeadline, today) : null);

/** Days from today until the event starts (0 = today). */
export const daysUntil = (start: string, today = todayIso()) => Math.round((toMs(start) - toMs(today)) / DAY);
