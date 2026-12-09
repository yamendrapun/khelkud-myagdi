import Link from "next/link";
import { DeleteEventButton } from "@/components/dash-buttons";
import { PhoneList, StatusBadge, eventPhones } from "@/components/event-bits";
import { Icon } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";
import { getLang, requireSession } from "@/lib/auth";
import { dateMain, money } from "@/lib/dates";
import { getData } from "@/lib/db";
import { CAT_INFO, L, t } from "@/lib/i18n";
import { can } from "@/lib/permissions";
import { eventsFor, orgMap } from "@/lib/queries";
import { cn } from "@/lib/utils";

const SPORTS = new Set(["football", "volleyball", "taro"]);

export default async function DashEvents({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const s = await requireSession();
  const lang = await getLang();
  const sp = await searchParams;
  const d = await getData();
  const list = eventsFor(d, s).reverse();
  const orgs = orgMap(d);

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex items-center justify-between gap-4">
        {sp.saved ? (
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-700">
            <Icon name="check" />
            {t(lang, "saved")}
          </p>
        ) : (
          <span />
        )}
        <Link href="/dashboard/events/new" className={buttonVariants()}>
          <Icon name="plus" />
          {t(lang, "fNew")}
        </Link>
      </div>

      {list.length === 0 ? <p className="rounded-lg border bg-card p-6 text-center text-muted-foreground">{t(lang, "noMine")}</p> : null}

      <div className="overflow-hidden rounded-lg border bg-card">
        {list.map((e) => (
          <div key={e.id} className={cn("flex flex-wrap items-center gap-3 border-b p-3 last:border-0 md:flex-nowrap", sp.saved === String(e.id) && "bg-accent/10")}>
            <span className="grid size-10 shrink-0 place-items-center rounded-md text-white" style={{ background: CAT_INFO[e.cat].color }}>
              <Icon name={e.cat} className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <Link href={`/events/${e.id}`} className="font-semibold hover:text-primary">
                {L(e.title, lang)}
              </Link>
              <p className="text-xs text-muted-foreground">
                {dateMain(e, lang)} · {L(d.places[e.place], lang)}
                {can(s, "event:viewAll") ? ` · ${L(orgs[e.organizerId]?.name, lang)}` : ""}
              </p>
            </div>
            <div className="flex w-full items-start gap-1.5 text-xs md:w-52 md:shrink-0" title={t(lang, "dContact")}>
              {eventPhones(e).length ? (
                <>
                  <Icon name="phone" className="mt-0.5 size-3.5 text-muted-foreground" />
                  <PhoneList e={e} lang={lang} className="font-semibold" />
                </>
              ) : (
                <span className="text-muted-foreground md:pl-5">—</span>
              )}
            </div>
            <StatusBadge e={e} lang={lang} />
            <span className="inline-flex w-20 items-center justify-end gap-1 text-sm text-muted-foreground" title={t(lang, "thViews")}>
              <Icon name="eye" />
              {money(e.views, lang)}
            </span>
            <div className="flex gap-1">
              <Link href={`/dashboard/events/${e.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                {t(lang, "edit")}
              </Link>
              {SPORTS.has(e.cat) || e.bracket ? (
                <Link href={`/dashboard/events/${e.id}/tiesheet`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  <Icon name="bracket" />
                  {t(lang, "navTie")}
                </Link>
              ) : null}
              {can(s, "event:delete", e) ? <DeleteEventButton id={e.id} label={t(lang, "del")} confirmText={t(lang, "delQ")} /> : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
