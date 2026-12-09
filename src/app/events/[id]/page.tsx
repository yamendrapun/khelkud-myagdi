import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AwardsList } from "@/components/awards-list";
import { CatChip, EventBanner, EventCard, eventPhones, PhoneList, StatusBadge, VerifiedMark } from "@/components/event-bits";
import { Icon, type IconName } from "@/components/icon";
import { TrackView } from "@/components/track-view";
import { getLang } from "@/lib/auth";
import { awardRows } from "@/lib/awards";
import { isTeamSport, regLeftStr, squadStr } from "@/lib/squad";
import { dateMain, fmtTime, num } from "@/lib/dates";
import { getData } from "@/lib/db";
import { L, t } from "@/lib/i18n";
import { orgMap, publicBracket, regOpen, upcoming } from "@/lib/queries";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const lang = await getLang();
  const d = await getData();
  const e = d.events.find((x) => x.id === Number(id));
  if (!e) return {};
  const title = L(e.title, lang);
  const description = `${dateMain(e, lang)} · ${L(d.places[e.place], lang)} — ${L(e.desc, lang)}`.slice(0, 200);
  return {
    title,
    description,
    openGraph: { title, description, url: `/events/${e.id}`, ...(e.bannerUrl ? { images: [e.bannerUrl] } : {}) },
  };
}

export default async function EventPage({ params }: { params: Params }) {
  const { id } = await params;
  const lang = await getLang();
  const d = await getData();
  const e = d.events.find((x) => x.id === Number(id));
  if (!e) notFound();
  const org = orgMap(d)[e.organizerId];
  const place = L(d.places[e.place], lang) || e.place;
  const related = upcoming(d.events)
    .filter((x) => x.id !== e.id && (x.cat === e.cat || x.place === e.place))
    .slice(0, 3);
  const awards = awardRows(e);
  // The team count isn't final while registration is still open, so it is shown only after the deadline.
  const open = regOpen(e);

  const facts: { icon: IconName; label: string; value: React.ReactNode; sub?: string }[] = [
    { icon: "calendar", label: t(lang, "dWhen"), value: dateMain(e, lang), sub: fmtTime(e.time, lang) },
    { icon: "pin", label: t(lang, "dWhere"), value: place },
    {
      icon: "building",
      label: t(lang, "dOrg"),
      value: (
        <span className="inline-flex items-center gap-1">
          {L(org?.name, lang)}
          {org?.verified ? <VerifiedMark lang={lang} /> : null}
        </span>
      ),
    },
    ...(L(e.entryFee, lang) ? [{ icon: "ticket" as IconName, label: t(lang, "dEntry"), value: L(e.entryFee, lang) }] : []),
    // All phone numbers in one box: the main contact first, then role-labelled ones, one per line.
    ...(eventPhones(e).length
      ? [
          {
            icon: "phone" as IconName,
            label: t(lang, "dContact"),
            value: <PhoneList e={e} lang={lang} />,
          },
        ]
      : []),
    ...(e.teams && !open
      ? [isTeamSport(e.cat)
          ? { icon: "users" as IconName, label: t(lang, "dTotalTeams"), value: t(lang, "teamsN", { n: e.teams }) }
          : { icon: "users" as IconName, label: t(lang, "dEntrants"), value: t(lang, "regCount", { n: e.teams }) }]
      : []),
    ...(e.regDeadline
      ? [
          {
            icon: "clock" as IconName,
            label: t(lang, "dRegBy"),
            value: e.regDeadlineTime
              ? t(lang, "regByTime", { d: dateMain({ start: e.regDeadline, end: e.regDeadline }, lang), t: fmtTime(e.regDeadlineTime, lang) })
              : dateMain({ start: e.regDeadline, end: e.regDeadline }, lang),
            sub: regLeftStr(e, lang),
          },
        ]
      : []),
    ...(squadStr(e.squad, lang) ? [{ icon: "list" as IconName, label: t(lang, "dReg"), value: squadStr(e.squad, lang) }] : []),
  ];

  return (
    <div>
      <TrackView eventId={e.id} />
      <div className="container-page pt-6">
        <Link href="/events" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <Icon name="arrowL" />
          {t(lang, "backTo")}
        </Link>
      </div>

      <div className="container-page mt-4">
        <div className="relative overflow-hidden rounded-xl">
          <EventBanner e={e} lang={lang} large className="aspect-[2/1] md:aspect-[3/1]" />
        </div>
      </div>

      <div className="container-page mt-6 grid grid-cols-1 gap-8">
        <div className="grid content-start gap-8">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <CatChip cat={e.cat} lang={lang} />
              <StatusBadge e={e} lang={lang} />
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Icon name="eye" />
                {t(lang, "viewsN", { n: e.views })}
              </span>
            </div>
            <h1 className="mt-2 text-3xl leading-tight font-extrabold text-secondary md:text-4xl">{L(e.title, lang)}</h1>
          </div>

          <dl className="grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2">
            {facts.map((f) => (
              <div key={f.label} className="flex gap-3 bg-card p-4">
                <Icon name={f.icon} className="mt-0.5 size-5 text-primary" />
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground">{f.label}</dt>
                  <dd className="font-bold">{f.value}</dd>
                  {f.sub ? <dd className="text-xs text-muted-foreground">{f.sub}</dd> : null}
                </div>
              </div>
            ))}
          </dl>

          {e.bracket && !publicBracket(e) && e.regDeadline ? (
            <p className="flex items-center gap-3 rounded-lg border-l-4 border-accent bg-card p-4 text-sm">
              <Icon name="bracket" className="size-8 text-muted-foreground" />
              {t(lang, "tsHiddenNote", { d: dateMain({ start: e.regDeadline, end: e.regDeadline }, lang) })}
            </p>
          ) : null}
          {publicBracket(e) ? (
            <Link href={`/tiesheet?e=${e.id}`} className="flex items-center gap-4 rounded-lg border-l-4 border-primary bg-card p-4 hover:shadow-md">
              <Icon name="bracket" className="size-8 text-primary" />
              <div className="flex-1">
                <p className="font-bold">{t(lang, "viewTie")}</p>
                <p className="text-sm text-muted-foreground">{t(lang, "tieCardText")}</p>
              </div>
              <Icon name="chevR" />
            </Link>
          ) : null}

          <section>
            <h2 className="mb-2 text-xl font-bold">{t(lang, "about")}</h2>
            <p className="leading-relaxed whitespace-pre-line">{L(e.desc, lang)}</p>
          </section>

          {e.sched.length ? (
            <section>
              <h2 className="mb-3 text-xl font-bold">{t(lang, "dSched")}</h2>
              <ol className="grid gap-2 border-l-2 border-primary/30 pl-4">
                {e.sched.map((s, i) => (
                  <li key={i} className="relative">
                    <span className="absolute top-2 -left-[21px] size-2.5 rounded-full bg-primary" />
                    {L(s, lang)}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {awards.length ? (
            <section>
              <h2 className="mb-3 text-xl font-bold">{t(lang, "awTitle")}</h2>
              <AwardsList rows={awards} lang={lang} />
            </section>
          ) : null}

          {e.rules?.length ? (
            <section>
              <h2 className="mb-3 text-xl font-bold">{t(lang, "dRules")}</h2>
              <ol className="grid list-decimal gap-1.5 pl-6 text-sm leading-relaxed marker:font-semibold marker:text-muted-foreground">
                {e.rules.map((r, i) => (
                  <li key={i}>{L(r, lang)}</li>
                ))}
              </ol>
            </section>
          ) : null}


          {e.sponsors?.length ? (
            <section>
              <h2 className="mb-3 text-xl font-bold">{t(lang, "orgSponsors")}</h2>
              <div className="flex flex-wrap gap-2">
                {e.sponsors.map((s, i) => (
                  <span key={i} className="rounded-md border bg-card px-3 py-2 text-sm font-semibold">
                    {L(s, lang)}
                  </span>
                ))}
              </div>
            </section>
          ) : null}
        </div>

      </div>

      {related.length ? (
        <section className="container-page mt-12">
          <h2 className="mb-4 text-2xl font-extrabold text-secondary">{t(lang, "related")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((x) => (
              <EventCard key={x.id} e={x} lang={lang} org={orgMap(d)[x.organizerId]} places={d.places} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
