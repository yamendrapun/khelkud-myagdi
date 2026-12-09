import { awardKeys, awardRows } from "@/lib/awards";
import { dateMain, fmtTime, regDaysLeft } from "@/lib/dates";
import { L, t } from "@/lib/i18n";
import { isTeamSport, regLeftStr, squadStr } from "@/lib/squad";
import type { Award, Contact, EventItem, Lang, Organizer, Text } from "@/lib/types";
import { asciiDigits, normalizePhone } from "@/lib/utils";
import { AwardsList } from "./awards-list";
import { EventCard, PhoneList, VerifiedMark } from "./event-bits";
import { Icon, type IconName } from "./icon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/**
 * Read the event form as it is right now into an EventItem, the same way `saveEvent` will store it,
 * so the preview shows what visitors will see. Existing English text is kept when the Nepali is unchanged.
 */
export function draftFromForm(form: HTMLFormElement, base: EventItem | undefined, ownOrgId: string | undefined): EventItem {
  const f = new FormData(form);
  const s = (k: string) => String(f.get(k) ?? "").trim();
  const both = (ne: string, en: string): Text => ({ ne: ne || en, en: en || ne });
  const keep = (old: Text | undefined, ne: string): Text => (old && old.ne === ne ? old : { ne, en: ne });
  const list = (k: string, old?: Text[]) =>
    s(k)
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => keep(old?.find((o) => o.ne === x), x));
  const num = (k: string, max: number) => Math.min(max, Math.max(0, Math.floor(Number(s(k)) || 0)));
  const cat = (s("cat") || base?.cat || "football") as EventItem["cat"];
  const start = s("start");
  const contacts: Contact[] = s("contacts")
    .split("\n")
    .map((l) => asciiDigits(l.trim()).match(/^(.+?)\s*[:–-]\s*([+\d][\d\s-]{6,})$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ role: keep(base?.contacts?.find((c) => c.role.ne === m[1].trim())?.role, m[1].trim()), phone: normalizePhone(m[2]) }));
  const awards: Award[] = awardKeys(cat)
    .map((key) => {
      const old = base?.awards?.find((a) => a.key === key);
      const prize = s(`aw_prize_${key}`);
      const who = s(`aw_who_${key}`);
      return { key, prize: prize ? keep(old?.prize, prize) : undefined, who: who ? keep(old?.who, who) : undefined };
    })
    .filter((a) => a.prize || a.who);
  const side = num("side", 30);
  const players = num("players", 99);
  return {
    ...(base ?? { views: 0, createdAt: new Date().toISOString() }),
    id: base?.id ?? 0,
    organizerId: s("organizerId") || base?.organizerId || ownOrgId || "",
    title: both(s("titleNe"), s("titleEn")),
    cat,
    place: s("place"),
    start,
    end: s("end") || start,
    time: s("time"),
    regDeadline: cat !== "mela" && isDate(s("regDeadline")) ? s("regDeadline") : undefined,
    regDeadlineTime: s("regDeadlineTime") || undefined,
    contact: normalizePhone(s("contact")),
    contacts: contacts.length ? contacts : undefined,
    entryFee: both(s("entryFee"), s("entryFeeEn")),
    desc: both(s("desc"), s("descEn")),
    sched: list("sched", base?.sched),
    rules: list("rules", base?.rules),
    sponsors: list("sponsors", base?.sponsors),
    teams: num("teams", 999),
    squad: isTeamSport(cat) && (side || players) ? { side: side || undefined, players, managers: num("managers", 9) } : undefined,
    bannerUrl: /^(https:\/\/|\/)/.test(s("bannerUrl")) ? s("bannerUrl") : undefined,
    awards,
  };
}

/** Live preview of an event before it is saved: its card in lists and the top of its page. */
export function EventPreview({ e, lang, places, org }: { e: EventItem | null; lang: Lang; places: Record<string, Text>; org?: Organizer }) {
  const ready = !!e && !!e.title.ne && isDate(e.start);
  const regOpen = ready && (regDaysLeft(e) ?? -1) >= 0;
  const facts: { icon: IconName; label: string; value: React.ReactNode; sub?: string }[] = !ready
    ? []
    : [
        { icon: "calendar", label: t(lang, "dWhen"), value: dateMain(e, lang), sub: e.time ? fmtTime(e.time, lang) : undefined },
        { icon: "pin", label: t(lang, "dWhere"), value: L(places[e.place], lang) || e.place },
        ...(org
          ? [{ icon: "building" as IconName, label: t(lang, "dOrg"), value: <span className="inline-flex items-center gap-1">{L(org.name, lang)}{org.verified ? <VerifiedMark lang={lang} /> : null}</span> }]
          : []),
        ...(L(e.entryFee, lang) ? [{ icon: "ticket" as IconName, label: t(lang, "dEntry"), value: L(e.entryFee, lang) }] : []),
        ...(e.contact || e.contacts?.length ? [{ icon: "phone" as IconName, label: t(lang, "dContact"), value: <PhoneList e={e} lang={lang} /> }] : []),
        // Like the event page: the team count isn't shown while registration is open.
        ...(e.teams && !regOpen
          ? [isTeamSport(e.cat)
              ? { icon: "users" as IconName, label: t(lang, "dTotalTeams"), value: t(lang, "teamsN", { n: e.teams }) }
              : { icon: "users" as IconName, label: t(lang, "dEntrants"), value: t(lang, "regCount", { n: e.teams }) }]
          : []),
        ...(e.regDeadline
          ? [{
              icon: "clock" as IconName,
              label: t(lang, "dRegBy"),
              value: e.regDeadlineTime
                ? t(lang, "regByTime", { d: dateMain({ start: e.regDeadline, end: e.regDeadline }, lang), t: fmtTime(e.regDeadlineTime, lang) })
                : dateMain({ start: e.regDeadline, end: e.regDeadline }, lang),
              sub: regLeftStr(e, lang),
            }]
          : []),
        ...(squadStr(e.squad, lang) ? [{ icon: "list" as IconName, label: t(lang, "dReg"), value: squadStr(e.squad, lang) }] : []),
      ];
  const awards = ready ? awardRows(e) : [];
  const rules = e?.rules ?? [];

  return (
    <Card className="border-2 border-dashed border-accent bg-accent/5" aria-label={t(lang, "fPreview")}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon name="eye" />
          {t(lang, "fPreview")}
        </CardTitle>
        <CardDescription>{t(lang, "fPreviewHint")}</CardDescription>
      </CardHeader>
      <CardContent>
        {!ready ? (
          <p className="text-sm text-muted-foreground">{t(lang, "fPreviewEmpty")}</p>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
            <div className="grid content-start gap-2">
              <p className="text-xs font-semibold text-muted-foreground">{t(lang, "fPreviewCard")}</p>
              {/* A preview: the card's link must not navigate away from the form. */}
              <div className="pointer-events-none select-none" aria-hidden="true">
                <EventCard e={e} lang={lang} org={org} places={places} />
              </div>
            </div>
            <div className="grid min-w-0 content-start gap-4">
              <p className="text-xs font-semibold text-muted-foreground">{t(lang, "fPreviewPage")}</p>
              <h3 className="text-2xl leading-tight font-extrabold text-secondary">{L(e.title, lang)}</h3>
              <dl className="grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2">
                {facts.map((f) => (
                  <div key={f.label} className="flex gap-3 bg-card p-3">
                    <Icon name={f.icon} className="mt-0.5 size-5 text-primary" />
                    <div className="min-w-0">
                      <dt className="text-xs font-semibold text-muted-foreground">{f.label}</dt>
                      <dd className="font-bold break-words">{f.value}</dd>
                      {f.sub ? <dd className="text-xs text-muted-foreground">{f.sub}</dd> : null}
                    </div>
                  </div>
                ))}
              </dl>
              {L(e.desc, lang) ? <p className="text-sm leading-relaxed whitespace-pre-line">{L(e.desc, lang)}</p> : null}
              {e.sched.length ? (
                <div>
                  <p className="mb-1 font-bold">{t(lang, "dSched")}</p>
                  <ul className="grid gap-1 text-sm">
                    {e.sched.map((x, i) => (
                      <li key={i}>• {L(x, lang)}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {awards.length ? (
                <div>
                  <p className="mb-2 font-bold">{t(lang, "awTitle")}</p>
                  <AwardsList rows={awards} lang={lang} />
                </div>
              ) : null}
              {rules.length ? (
                <div>
                  <p className="mb-1 font-bold">{t(lang, "dRules")}</p>
                  <ol className="grid list-decimal gap-1 pl-5 text-sm">
                    {rules.slice(0, 3).map((r, i) => (
                      <li key={i}>{L(r, lang)}</li>
                    ))}
                  </ol>
                  {rules.length > 3 ? <p className="mt-1 text-xs text-muted-foreground">{t(lang, "moreRules", { n: rules.length - 3 })}</p> : null}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
