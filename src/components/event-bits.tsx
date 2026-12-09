import Link from "next/link";
import { dateMain, daysUntil, num, regDaysLeft, statusOf } from "@/lib/dates";
import { regLeftStr } from "@/lib/squad";
import { CAT_INFO, L, t } from "@/lib/i18n";
import type { EventItem, Lang, Organizer, Text } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";
import { Badge } from "./ui/badge";

export function statusLabel(e: EventItem, lang: Lang): string {
  const s = statusOf(e);
  if (s === "live") return t(lang, "stLive");
  if (s === "finished") return t(lang, "stDone");
  const n = daysUntil(e.start);
  return n === 0 ? t(lang, "stToday") : n === 1 ? t(lang, "stTomorrow") : t(lang, "stIn", { n });
}

export function StatusBadge({ e, lang, className }: { e: EventItem; lang: Lang; className?: string }) {
  const s = statusOf(e);
  return (
    <Badge variant={s} className={className}>
      {s === "live" ? <span className="size-1.5 animate-pulse rounded-full bg-white" /> : null}
      {statusLabel(e, lang)}
    </Badge>
  );
}

export function CatChip({ cat, lang, className }: { cat: EventItem["cat"]; lang: Lang; className?: string }) {
  const c = CAT_INFO[cat];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide", className)} style={{ color: c.color }}>
      <Icon name={cat} className="size-3.5" />
      {c[lang]}
    </span>
  );
}

/** The event's own banner, or a clean category banner when there is none. */
export function EventBanner({ e, lang, className, large }: { e: EventItem; lang: Lang; className?: string; large?: boolean }) {
  const c = CAT_INFO[e.cat];
  if (e.bannerUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={e.bannerUrl} alt="" className={cn("w-full object-cover object-top", className)} />;
  }
  return (
    <div className={cn("relative overflow-hidden text-white", className)} style={{ background: `linear-gradient(135deg, ${c.color}, ${c.color}cc 60%, #13204a)` }}>
      <Icon name={e.cat} className="absolute -right-6 -bottom-8 size-44 text-white/15" strokeWidth={1.2} />
      <div className={cn("relative flex h-full flex-col justify-between p-4", large && "p-6 md:p-8")}>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold">
          <Icon name={e.cat} className="size-3.5" />
          {c[lang]}
        </span>
        {large ? <p className="max-w-xl text-2xl font-extrabold leading-tight md:text-4xl">{L(e.title, lang)}</p> : null}
      </div>
    </div>
  );
}

export function VerifiedMark({ lang }: { lang: Lang }) {
  return (
    <span title={t(lang, "verified")} className="inline-flex text-verified">
      <Icon name="verified" className="size-4" />
      <span className="sr-only">{t(lang, "verified")}</span>
    </span>
  );
}

export function EventCard({ e, lang, org, places }: { e: EventItem; lang: Lang; org?: Organizer; places: Record<string, Text> }) {
  return (
    <Link href={`/events/${e.id}`} className="group flex flex-col overflow-hidden rounded-lg border bg-card transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative">
        <EventBanner e={e} lang={lang} className="aspect-[2/1]" />
        <StatusBadge e={e} lang={lang} className="absolute top-3 right-3 shadow-sm" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <CatChip cat={e.cat} lang={lang} />
        <h3 className="text-[17px] leading-snug font-bold group-hover:text-primary">{L(e.title, lang)}</h3>
        <div className="mt-auto grid min-w-0 gap-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Icon name="calendar" />
            <span className="font-semibold text-foreground">{dateMain(e, lang)}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Icon name="pin" />
            {L(places[e.place], lang) || e.place}
          </span>
          {(regDaysLeft(e) ?? -1) >= 0 ? (
            <span className="flex items-center gap-1.5 font-semibold text-primary">
              <Icon name="clock" />
              {t(lang, "regOpenCard", { d: regLeftStr(e, lang) })}
            </span>
          ) : null}
          {org ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <Icon name="building" />
              <span className="truncate">{L(org.name, lang)}</span>
              {org.verified ? <VerifiedMark lang={lang} /> : null}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}

export function SectionHead({ title, sub, href, linkLabel }: { title: string; sub?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-2xl font-extrabold text-secondary">{title}</h2>
        {sub ? <p className="mt-1 text-sm text-muted-foreground">{sub}</p> : null}
      </div>
      {href ? (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">
          {linkLabel}
          <Icon name="arrowR" />
        </Link>
      ) : null}
    </div>
  );
}

/** All of an event's phone numbers: the main contact first (unless it is also listed with a role), then role-labelled ones. */
export function eventPhones(e: Pick<EventItem, "contact" | "contacts">): { phone: string; role?: Text }[] {
  return [...(e.contact && !e.contacts?.some((c) => c.phone === e.contact) ? [{ phone: e.contact }] : []), ...(e.contacts ?? [])];
}

/** Phone numbers one per line, each with its role (if any) and a tap-to-call link. */
export function PhoneList({ e, lang, className }: { e: Pick<EventItem, "contact" | "contacts">; lang: Lang; className?: string }) {
  const phones = eventPhones(e);
  if (!phones.length) return null;
  return (
    <span className={cn("grid gap-1", className)}>
      {phones.map((c) => (
        <span key={c.phone} className="flex flex-wrap items-baseline gap-x-1.5">
          {c.role ? <span className="text-[0.9em] font-normal text-muted-foreground">{L(c.role, lang)}:</span> : null}
          <a href={`tel:${c.phone}`} className="whitespace-nowrap hover:underline">
            {num(c.phone, lang)}
          </a>
        </span>
      ))}
    </span>
  );
}
