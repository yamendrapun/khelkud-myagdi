import Link from "next/link";
import { CopyButton } from "@/components/copy-button";
import { Icon, type IconName } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getLang, requireSession } from "@/lib/auth";
import { dateMain, money, statusOf } from "@/lib/dates";
import { getData } from "@/lib/db";
import { L, t } from "@/lib/i18n";
import { can } from "@/lib/permissions";
import { eventsFor } from "@/lib/queries";

export default async function Overview() {
  const s = await requireSession();
  const lang = await getLang();
  const d = await getData();
  const mine = eventsFor(d, s);
  const org = s.role === "org" ? d.organizers.find((o) => o.id === s.orgId) : null;
  const withSponsors = mine.filter((e) => e.sponsors?.length).sort((a, b) => b.views - a.views);

  const kpis: { icon: IconName; label: string; value: string }[] = [
    { icon: "calendar", label: t(lang, "kEvents"), value: money(mine.length, lang) },
    { icon: "clock", label: t(lang, "kUpcoming"), value: money(mine.filter((e) => statusOf(e) !== "finished").length, lang) },
    { icon: "eye", label: t(lang, "kViews"), value: money(mine.reduce((n, e) => n + e.views, 0), lang) },
    can(s, "ad:manage")
      ? { icon: "megaphone", label: t(lang, "kAds"), value: money(d.ads.filter((a) => a.active).length, lang) }
      : { icon: "users", label: t(lang, "kTeams"), value: money(mine.reduce((n, e) => n + e.teams, 0), lang) },
  ];
  const pending = can(s, "organizer:verify") ? d.organizers.filter((o) => !o.verified).length : 0;

  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="p-4">
            <Icon name={k.icon} className="size-5 text-primary" />
            <p className="mt-2 text-2xl font-extrabold">{k.value}</p>
            <p className="text-sm text-muted-foreground">{k.label}</p>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/dashboard/events/new" className={buttonVariants()}>
          <Icon name="plus" />
          {t(lang, "fNew")}
        </Link>
        {org ? (
          <Link href={`/events?q=${encodeURIComponent(org.name.en)}`} className={buttonVariants({ variant: "outline" })}>
            {t(lang, "pfPublic")}
          </Link>
        ) : null}
        {pending ? (
          <Link href="/dashboard/organizers" className={buttonVariants({ variant: "outline" })}>
            {t(lang, "pendingS")}: {money(pending, lang)}
          </Link>
        ) : null}
      </div>

      {org ? (
        <p className="rounded-lg border bg-card p-4 text-sm">
          <Icon name="verified" className={org.verified ? "mr-2 inline size-5 text-verified" : "mr-2 inline size-5 text-muted-foreground"} />
          {org.verified ? t(lang, "pfVerified") : t(lang, "pfNotVerified")}
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t(lang, "spReport")}</CardTitle>
          <CardDescription>{t(lang, "spReportSub")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2">
          {withSponsors.length === 0 ? <p className="text-sm text-muted-foreground">{t(lang, "noSponsors")}</p> : null}
          {withSponsors.map((e) => {
            const report = t(lang, "repEvent", {
              t: L(e.title, lang),
              d: dateMain(e, lang),
              p: L(d.places[e.place], lang),
              s: e.sponsors!.map((x) => L(x, lang)).join(", "),
              n: money(e.views, lang),
            });
            return (
              <div key={e.id} className="flex flex-wrap items-center gap-3 rounded-md border p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{L(e.title, lang)}</p>
                  <p className="text-xs text-muted-foreground">{e.sponsors!.map((x) => L(x, lang)).join(" · ")}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-bold">
                  <Icon name="eye" />
                  {money(e.views, lang)}
                </span>
                <CopyButton size="sm" variant="outline" text={report} label={t(lang, "copyReport")} doneLabel={t(lang, "reportCopied")} />
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
