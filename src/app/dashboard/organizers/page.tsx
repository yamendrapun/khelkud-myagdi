import { notFound } from "next/navigation";
import { VerifyButton } from "@/components/dash-buttons";
import { Icon } from "@/components/icon";
import { Badge } from "@/components/ui/badge";
import { getLang, requireSession } from "@/lib/auth";
import { money, num } from "@/lib/dates";
import { getData } from "@/lib/db";
import { L, t } from "@/lib/i18n";
import { can } from "@/lib/permissions";

export default async function OrganizersAdmin() {
  const s = await requireSession();
  if (!can(s, "organizer:verify")) notFound();
  const lang = await getLang();
  const d = await getData();
  const rows = [...d.organizers].sort((a, b) => Number(a.verified) - Number(b.verified) || a.name.en.localeCompare(b.name.en));

  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      {rows.map((o) => {
        const evs = d.events.filter((e) => e.organizerId === o.id);
        return (
          <div key={o.id} className="flex flex-wrap items-center gap-3 border-b p-3 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 font-semibold">
                {L(o.name, lang)}
                {o.verified ? <Icon name="verified" className="text-verified" /> : null}
              </p>
              <p className="text-xs text-muted-foreground">
                {num(o.phone, lang)} · {t(lang, "kEvents")}: {money(evs.length, lang)} · {t(lang, "kViews")}: {money(evs.reduce((n, e) => n + e.views, 0), lang)}
              </p>
            </div>
            <Badge variant={o.verified ? "upcoming" : "finished"}>{o.verified ? t(lang, "verifiedS") : t(lang, "pendingS")}</Badge>
            <VerifyButton id={o.id} label={o.verified ? t(lang, "unverifyOrg") : t(lang, "verifyOrg")} />
          </div>
        );
      })}
    </div>
  );
}
