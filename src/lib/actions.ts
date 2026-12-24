"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  asciiDigits,
  checkOtp,
  clearSession,
  createOtp,
  demoOtp,
  getSession,
  getVerifiedPhone,
  isOwnerPhone,
  normalizePhone,
  ownerPhones,
  setSession,
  setVerifiedPhone,
  validPhone,
} from "./auth";
import { awardKeys } from "./awards";
import { isDate, isTime } from "./dates";
import { t } from "./i18n";
import { isTeamSport } from "./squad";
import { applyDraw, checkSets, clearDownstream, makeBracket, resolveBracket, usesSets } from "./bracket";
import { getData, mutate } from "./db";
import { can, ownOrgId, sessionForPhone, type Action } from "./permissions";
import { AD_PLACES, CATEGORIES, type AdPlace, type Data, type StaffMember, type Award, type Category, type EventItem, type MatchResult, type Session, type Text } from "./types";

export type FormState = { ok?: boolean; error?: string; errorVars?: Record<string, string | number>; at?: number };

// Browsers send textarea line breaks as \r\n; store plain \n.
const str = (f: FormData, k: string) => String(f.get(k) ?? "").replace(/\r\n?/g, "\n").trim();
const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
/** Text typed once is used for both languages until the English is filled in. */
const both = (ne: string, en: string): Text => ({ ne: ne || en, en: en || ne });

/** Longest text accepted per field. Fields not listed here are single lines. */
const MAX_LINE = 300;
const MAX_TEXT: Record<string, number> = { desc: 5000, descEn: 5000, sched: 5000, rules: 10_000, sponsors: 5000, contacts: 5000, teams: 5000, sheet: 20_000, bannerUrl: 2000, link: 2000 };
const tooLong = (f: FormData) => [...f].some(([k, v]) => typeof v === "string" && v.length > (Object.hasOwn(MAX_TEXT, k) ? MAX_TEXT[k] : MAX_LINE));

/** Thrown inside mutate() when someone may not make the change, to tell it apart from a failed save. */
class Forbidden extends Error {}

function refreshPublic() {
  revalidatePath("/", "layout");
}

/* ---------------- Language ---------------- */
export async function setLang(lang: "ne" | "en") {
  const c = await cookies();
  c.set("lang", lang === "en" ? "en" : "ne", { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  refreshPublic();
}

/* ---------------- Login ---------------- */
export type LoginState = { step: "phone" | "code" | "register"; phone?: string; demoCode?: string; error?: string; wait?: number };

export async function requestCode(_: LoginState, f: FormData): Promise<LoginState> {
  const phone = normalizePhone(str(f, "phone"));
  if (!validPhone(phone)) return { step: "phone", error: "badPhone" };
  const r = await createOtp(phone);
  if ("limited" in r) return { step: "phone", phone, error: "tooManyCodes" };
  if ("wait" in r) return { step: "code", phone, wait: r.wait };
  return { step: "code", phone, demoCode: demoOtp() ? r.code : undefined };
}

export async function verifyCode(_: LoginState, f: FormData): Promise<LoginState> {
  const phone = normalizePhone(str(f, "phone"));
  if (!(await checkOtp(phone, str(f, "code")))) return { step: "code", phone, error: "badCode" };
  const session = sessionForPhone(await getData(), phone, ownerPhones());
  if (session) {
    await setSession(session);
    redirect("/dashboard");
  }
  await setVerifiedPhone(phone);
  return { step: "register", phone };
}

export async function registerOrg(_: LoginState, f: FormData): Promise<LoginState> {
  const phone = await getVerifiedPhone();
  if (!phone) return { step: "phone", error: "badCode" };
  if (tooLong(f)) return { step: "register", phone, error: "tTooLong" };
  const name = both(str(f, "nameNe"), str(f, "nameEn"));
  if (!name.ne) return { step: "register", phone, error: "tRequired" };
  const org = await mutate((d) => {
    const existing = d.organizers.find((o) => o.phone === phone);
    if (existing) return existing;
    const base = (name.en || "org").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "org";
    let id = base;
    for (let i = 2; d.organizers.some((o) => o.id === id); i++) id = `${base}-${i}`;
    const o = { id, name, phone, verified: false, createdAt: new Date().toISOString() };
    d.organizers.push(o);
    return o;
  });
  await setSession({ role: "org", phone, orgId: org.id });
  redirect("/dashboard");
}

/** One entry point for the three login steps, so the form can keep a single state. */
export async function loginAction(prev: LoginState, f: FormData): Promise<LoginState> {
  switch (str(f, "step")) {
    case "phone":
      return requestCode(prev, f);
    case "code":
      return verifyCode(prev, f);
    case "register":
      return registerOrg(prev, f);
    default:
      return { step: "phone" };
  }
}

export async function logout() {
  await clearSession();
  redirect("/");
}

/** Cancel this person's session version, so they are logged out on every device (see lib/jwt.ts). */
const bumpSessionVersion = (d: Data, phone: string) => {
  d.sessionVersions ??= {};
  d.sessionVersions[phone] = (d.sessionVersions[phone] ?? 0) + 1;
};

export async function logoutEverywhere() {
  const s = await need();
  await mutate((d) => bumpSessionVersion(d, s.phone));
  await clearSession();
  redirect("/login");
}

/* ---------------- Permission helpers ---------------- */
async function need(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

/** The logged-in person, if they may do this; throws otherwise. */
async function needCan(action: Action): Promise<Session> {
  const s = await need();
  if (!can(s, action)) throw new Error("forbidden");
  return s;
}

/** The logged-in person, if they may do this to the event; throws otherwise. */
async function needEvent(id: number, action: Action = "event:edit"): Promise<Session> {
  const s = await need();
  const d = await getData();
  if (!can(s, action, d.events.find((e) => e.id === id) ?? null)) throw new Error("forbidden");
  return s;
}

/* ---------------- Events ---------------- */
const count = (f: FormData, k: string, max: number) => Math.min(max, Math.max(0, Math.floor(Number(str(f, k)) || 0)));

function squadFrom(f: FormData) {
  const squad = { side: count(f, "side", 30) || undefined, players: count(f, "players", 99), managers: count(f, "managers", 9) };
  return squad.side || squad.players ? squad : undefined;
}

export async function saveEvent(_: FormState, f: FormData): Promise<FormState> {
  const s = await needCan("event:create");
  if (tooLong(f)) return { error: "tTooLong" };
  const id = Number(str(f, "id")) || 0;
  const cat = str(f, "cat") as Category;
  const start = str(f, "start");
  const end = str(f, "end") || start;
  const title = both(str(f, "titleNe"), str(f, "titleEn"));
  const place = str(f, "place");
  if (!title.ne || !isDate(start) || !isDate(end) || !place || !CATEGORIES.includes(cat)) return { error: "tRequired" };
  if (end < start) return { error: "tBadDate" };
  const regBy = str(f, "regDeadline");
  const regTime = str(f, "regDeadlineTime");
  // "Role: phone" per line, e.g. "सचिव: 9800000001".
  const contacts = lines(str(f, "contacts"))
    .map((l) => asciiDigits(l).match(/^(.+?)\s*[:–-]\s*([+\d][\d\s-]{6,})$/))
    .filter((m): m is RegExpMatchArray => !!m && validPhone(normalizePhone(m[2])))
    .map((m) => ({ role: both(m[1].trim(), ""), phone: normalizePhone(m[2]) }));
  if (regBy && (!isDate(regBy) || regBy > start)) return { error: "tBadRegDate" };
  const time = str(f, "time");
  const banner = str(f, "bannerUrl");

  const fields = {
    title,
    cat,
    place,
    start,
    end,
    time: isTime(time) ? time : "10:00",
    contact: normalizePhone(str(f, "contact")),
    regDeadline: cat !== "mela" && regBy ? regBy : undefined,
    regDeadlineTime: cat !== "mela" && regBy && isTime(regTime) ? regTime : undefined,
    rules: lines(str(f, "rules")).map((x) => both(x, "")),
    contacts: contacts.length ? contacts : undefined,
    entryFee: both(str(f, "entryFee"), str(f, "entryFeeEn")),
    desc: both(str(f, "desc"), str(f, "descEn")),
    sched: lines(str(f, "sched")).map((x) => both(x, "")),
    sponsors: lines(str(f, "sponsors")).map((x) => both(x, "")),
    teams: Math.min(999, Math.max(0, Math.floor(Number(str(f, "teams")) || 0))),
    squad: isTeamSport(cat) ? squadFrom(f) : undefined,
    // A web link, or an image in the site's public/ folder (e.g. /banners/cup.jpg).
    bannerUrl: /^https:\/\//.test(banner) || /^\/[\w./-]+\.(jpe?g|png|webp|gif)$/i.test(banner) ? banner : undefined,
  };
  const opt = (x: string) => (x ? both(x, "") : undefined);
  const awards: Award[] = awardKeys(cat)
    .map((key) => ({ key, prize: opt(str(f, `aw_prize_${key}`)), who: opt(str(f, `aw_who_${key}`)) }))
    .filter((a) => a.prize || a.who);

  let newId = id;
  try {
    await mutate((d) => {
      if (id) {
        const e = d.events.find((x) => x.id === id);
        if (!e || !can(s, "event:edit", e)) throw new Forbidden();
        // Keep existing translations when the text in that language didn't change.
        const keep = (oldT: Text[] | undefined, newT: Text[]) => newT.map((n) => oldT?.find((o) => o.ne === n.ne) ?? n);
        const keepOne = (o: Text | undefined, n: Text | undefined) => (o && n && o.ne === n.ne ? o : n);
        const merged = awards.map((a) => {
          const was = e.awards?.find((x) => x.key === a.key);
          return { key: a.key, prize: keepOne(was?.prize, a.prize), who: keepOne(was?.who, a.who) };
        });
        const keepContacts = fields.contacts?.map((c) => ({ ...c, role: e.contacts?.find((o) => o.role.ne === c.role.ne)?.role ?? c.role }));
        Object.assign(e, fields, {
          sched: keep(e.sched, fields.sched),
          sponsors: keep(e.sponsors, fields.sponsors),
          rules: keep(e.rules, fields.rules),
          contacts: keepContacts,
          awards: merged,
        });
        if (can(s, "event:createForAnyOrg") && d.organizers.some((o) => o.id === str(f, "organizerId"))) e.organizerId = str(f, "organizerId");
      } else {
        const organizerId = (can(s, "event:createForAnyOrg") ? str(f, "organizerId") : ownOrgId(s)) ?? "";
        if (!d.organizers.some((o) => o.id === organizerId)) throw new Forbidden();
        newId = d.nextEventId++;
        const e: EventItem = { id: newId, organizerId, views: 0, createdAt: new Date().toISOString(), ...fields, awards };
        d.events.push(e);
      }
    });
  } catch (err) {
    if (err instanceof Forbidden) return { error: "forbidden" };
    console.error("saveEvent failed", err);
    return { error: "tSaveFailed" };
  }
  refreshPublic();
  redirect(`/dashboard/events?saved=${newId}`);
}

export async function deleteEvent(id: number) {
  await needEvent(id, "event:delete");
  await mutate((d) => {
    d.events = d.events.filter((e) => e.id !== id);
  });
  refreshPublic();
}

/* ---------------- Tie sheets ---------------- */
export async function createBracket(eventId: number, _: FormState, f: FormData): Promise<FormState> {
  await needEvent(eventId);
  if (tooLong(f)) return { error: "tTooLong" };
  const raw = lines(str(f, "teams"));
  const isBye = (l: string) => /^(bye|बाई|-|—)$/i.test(l);
  const names = raw.filter((l) => !isBye(l));
  const shuffle = str(f, "mode") === "draw";
  const err = await mutate((d): FormState | null => {
    const e = d.events.find((x) => x.id === eventId)!;
    // Exact draw: each line is a first-round spot in order, and "bye" leaves that spot empty.
    if (raw.some(isBye)) {
      const n = raw.length;
      if (n < 4 || n > 32 || (n & (n - 1)) !== 0) return { error: "tsByeCount", errorVars: { n } };
      let next = 0;
      const slots = raw.map((l) => (isBye(l) ? null : next++));
      for (let m = 0; m < n / 2; m++) if (slots[2 * m] === null && slots[2 * m + 1] === null) return { error: "tDoubleBye" };
      e.bracket = { teams: names.map((x) => both(x, "")), slots, res: [], ...(usesSets(e.cat) ? { bestOf: 3 as const } : {}) };
      e.teams = names.length;
      return null;
    }
    // Generate for the event's total teams; typed names fill the first spots, the rest are "Team N".
    const total = e.teams >= 2 ? e.teams : names.length;
    if (names.length > total) return { error: "tsTooMany", errorVars: { n: total } };
    if (total < 2 || total > 32) return { error: "tsMin" };
    const list = Array.from({ length: total }, (_, i) => (names[i] ? both(names[i], "") : { ne: t("ne", "tsTeamN", { n: i + 1 }), en: t("en", "tsTeamN", { n: i + 1 }) }));
    const b = makeBracket(list, shuffle);
    if (usesSets(e.cat)) b.bestOf = 3;
    e.bracket = b;
    e.teams = total;
    return null;
  });
  if (err) return err;
  refreshPublic();
  return { ok: true, at: Date.now() };
}

export async function deleteBracket(eventId: number) {
  await needEvent(eventId);
  await mutate((d) => {
    const e = d.events.find((x) => x.id === eventId)!;
    delete e.bracket;
  });
  refreshPublic();
}

export async function setBestOf(eventId: number, bestOf: 3 | 5) {
  await needEvent(eventId);
  await mutate((d) => {
    const e = d.events.find((x) => x.id === eventId)!;
    if (e.bracket) e.bracket.bestOf = bestOf === 5 ? 5 : 3;
  });
  refreshPublic();
}

/**
 * Save the tie sheet editor in one go: team names (existing ones first, then any new ones) and the first-round draw.
 * Teams not placed in the draw are removed.
 */
export async function saveSheet(eventId: number, _: FormState, f: FormData): Promise<FormState> {
  await needEvent(eventId);
  if (tooLong(f)) return { error: "tTooLong" };
  let input: { names?: unknown; slots?: unknown };
  try {
    input = JSON.parse(str(f, "sheet")) ?? {};
  } catch {
    return { error: "forbidden" };
  }
  const names = Array.isArray(input.names) ? input.names.map((x) => String(x ?? "").trim()) : [];
  const slots = Array.isArray(input.slots) ? input.slots.map((x) => (x === null ? null : Number(x))) : [];
  if (names.some((n) => !n)) return { error: "tTeamName" };
  if (names.some((n) => n.length > MAX_LINE)) return { error: "tTooLong" };
  try {
    return await mutate((d): FormState => {
      const e = d.events.find((x) => x.id === eventId)!;
      if (!e.bracket || names.length < e.bracket.teams.length || names.length > e.bracket.teams.length + e.bracket.slots.length) return { error: "forbidden" };
      // Work on a copy so nothing changes unless the whole edit is valid.
      const b = structuredClone(e.bracket);
      // Keep the English name when the Nepali one didn't change.
      b.teams = names.map((n, i) => (b.teams[i]?.ne === n ? b.teams[i] : both(n, "")));
      const err = applyDraw(b, slots);
      if (err) return { error: err };
      e.bracket = b;
      e.teams = b.teams.length;
      return { ok: true, at: Date.now() };
    });
  } finally {
    refreshPublic();
  }
}

export async function saveMatch(eventId: number, r: number, m: number, _: FormState, f: FormData): Promise<FormState> {
  await needEvent(eventId);
  if (tooLong(f)) return { error: "tTooLong" };
  const date = str(f, "date");
  const time = str(f, "time");
  const noteTxt = str(f, "note");
  const motmTxt = str(f, "motm");
  const n = (k: string) => (str(f, k) === "" ? null : Number(str(f, k)));

  try {
    return await mutate((d): FormState => {
      const e = d.events.find((x) => x.id === eventId)!;
      const b = e.bracket;
      if (!b) return { error: "forbidden" };
      const before = resolveBracket(b).rounds[r]?.[m];
      if (!before || before.bye) return { error: "forbidden" };

      const rec: MatchResult = { date: isDate(date) ? date : undefined, time: isTime(time) ? time : undefined };
      const bothKnown = before.a !== null && before.b !== null && before.a >= 0 && before.b >= 0;

      if (bothKnown && usesSets(e.cat)) {
        const bo = b.bestOf ?? 3;
        const sets: [number, number][] = [];
        let gap = false;
        for (let i = 0; i < bo; i++) {
          const x = n(`s${i}a`);
          const y = n(`s${i}b`);
          if (x === null && y === null) {
            gap = true;
            continue;
          }
          if (gap || x === null || y === null) return { error: "tSetGap" };
          sets.push([x, y]);
        }
        if (sets.length) {
          const c = checkSets(sets, bo);
          if (!c.ok) return { error: c.error };
          Object.assign(rec, { sets, sa: c.sa, sb: c.sb });
          if (c.w !== undefined) rec.w = c.w;
        }
      } else if (bothKnown) {
        const sa = n("sa");
        const sb = n("sb");
        if (sa !== null && sb !== null) {
          const valid = (x: number) => Number.isInteger(x) && x >= 0 && x <= 999;
          if (!valid(sa) || !valid(sb)) return { error: "tBadScore" };
          const picked = str(f, "w");
          let w: 0 | 1 | undefined = picked === "0" ? 0 : picked === "1" ? 1 : undefined;
          if (sa !== sb) w = sa > sb ? 0 : 1;
          if (w === undefined) return { error: "tTieDraw" };
          Object.assign(rec, { sa, sb, w });
        }
      }
      if (rec.w !== undefined && noteTxt) {
        const prev = b.res[r]?.[m]?.note;
        rec.note = prev && (prev.ne === noteTxt || prev.en === noteTxt) ? prev : both(noteTxt, "");
      }
      if (bothKnown && motmTxt) {
        const prev = b.res[r]?.[m]?.motm;
        rec.motm = prev && (prev.ne === motmTxt || prev.en === motmTxt) ? prev : both(motmTxt, "");
      }

      b.res ??= [];
      while (b.res.length <= r) b.res.push([]);
      b.res[r][m] = rec;
      const after = resolveBracket(b).rounds[r][m];
      if (after.winner !== before.winner) clearDownstream(b, r, m);
      return { ok: true, at: Date.now() };
    });
  } finally {
    refreshPublic();
  }
}

/* ---------------- Ads ---------------- */
export async function saveAd(_: FormState, f: FormData): Promise<FormState> {
  await needCan("ad:manage");
  if (tooLong(f)) return { error: "tTooLong" };
  const places = AD_PLACES.filter((p) => f.getAll("places").includes(p)) as AdPlace[];
  if (!places.length) return { error: "tNoPlace" };
  const biz = both(str(f, "bizNe"), str(f, "bizEn"));
  if (!biz.ne) return { error: "tRequired" };
  const link = str(f, "link");
  const fields = {
    biz,
    tag: both(str(f, "tagNe"), str(f, "tagEn")),
    phone: normalizePhone(str(f, "phone")),
    link: /^https?:\/\//.test(link) ? link : "",
    places,
    color: /^#[0-9a-fA-F]{6}$/.test(str(f, "color")) ? str(f, "color") : "#13204A",
  };
  const id = Number(str(f, "id")) || 0;
  await mutate((d) => {
    const ad = d.ads.find((a) => a.id === id);
    if (ad) Object.assign(ad, fields);
    else d.ads.push({ id: d.nextAdId++, active: true, views: 0, clicks: 0, ...fields });
  });
  refreshPublic();
  redirect("/dashboard/ads");
}

export async function toggleAd(id: number) {
  await needCan("ad:manage");
  await mutate((d) => {
    const ad = d.ads.find((a) => a.id === id);
    if (ad) ad.active = !ad.active;
  });
  refreshPublic();
}

export async function deleteAd(id: number) {
  await needCan("ad:manage");
  await mutate((d) => {
    d.ads = d.ads.filter((a) => a.id !== id);
  });
  refreshPublic();
}

/* ---------------- Organizers ---------------- */
export async function toggleVerify(orgId: string) {
  await needCan("organizer:verify");
  await mutate((d) => {
    const o = d.organizers.find((x) => x.id === orgId);
    if (o) o.verified = !o.verified;
  });
  refreshPublic();
}

/* ---------------- Team ---------------- */
const STAFF_ROLES: StaffMember["role"][] = ["admin", "editor"];

export async function addStaff(_: FormState, f: FormData): Promise<FormState> {
  await needCan("team:manage");
  if (tooLong(f)) return { error: "tTooLong" };
  const phone = normalizePhone(str(f, "phone"));
  const role = str(f, "role") as StaffMember["role"];
  const name = both(str(f, "name"), "");
  if (!validPhone(phone)) return { error: "badPhone" };
  if (!STAFF_ROLES.includes(role) || !name.ne) return { error: "tRequired" };
  if (isOwnerPhone(phone)) return { error: "tOwner" };
  const err = await mutate((d): FormState | null => {
    d.staff ??= [];
    if (d.staff.some((m) => m.phone === phone)) return { error: "tStaffExists" };
    if (d.organizers.some((o) => o.phone === phone)) return { error: "tPhoneIsOrg" };
    d.staff.push({ phone, role, name, addedAt: new Date().toISOString() });
    return null;
  });
  if (err) return err;
  revalidatePath("/dashboard/team");
  return { ok: true, at: Date.now() };
}

export async function setStaffRole(phone: string, role: StaffMember["role"]) {
  const s = await needCan("team:manage");
  if (phone === s.phone) throw new Error("tSelf");
  if (!STAFF_ROLES.includes(role)) throw new Error("forbidden");
  await mutate((d) => {
    const m = d.staff?.find((x) => x.phone === phone);
    if (m) m.role = role;
    bumpSessionVersion(d, phone);
  });
  revalidatePath("/dashboard/team");
}

export async function removeStaff(phone: string) {
  const s = await needCan("team:manage");
  if (phone === s.phone) throw new Error("tSelf");
  await mutate((d) => {
    d.staff = (d.staff ?? []).filter((m) => m.phone !== phone);
    bumpSessionVersion(d, phone);
  });
  revalidatePath("/dashboard/team");
}
