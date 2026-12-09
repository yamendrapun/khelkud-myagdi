import Link from "next/link";
import { notFound } from "next/navigation";
import { AdForm } from "@/components/ad-form";
import { CopyButton } from "@/components/copy-button";
import { DeleteAdButton, ToggleAdButton } from "@/components/dash-buttons";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { getLang, requireSession } from "@/lib/auth";
import { money } from "@/lib/dates";
import { getData } from "@/lib/db";
import { L, t, type DictKey } from "@/lib/i18n";
import { can } from "@/lib/permissions";

const PL: Record<string, DictKey> = { home: "plHome", list: "plList", side: "plSide" };

export default async function AdsAdmin({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const s = await requireSession();
  if (!can(s, "ad:manage")) notFound();
  const lang = await getLang();
  const sp = await searchParams;
  const d = await getData();
  const editing = d.ads.find((a) => a.id === Number(sp.edit));

  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="overflow-hidden rounded-lg border bg-card">
        {d.ads.map((a) => {
          const rate = a.views ? ((a.clicks / a.views) * 100).toFixed(1) : "0";
          const report = t(lang, "repAd", { b: L(a.biz, lang), v: money(a.views, lang), c: money(a.clicks, lang), r: rate });
          return (
            <div key={a.id} className="flex flex-wrap items-center gap-3 border-b p-3 last:border-0">
              <span className="size-10 shrink-0 rounded-md" style={{ background: a.color }} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{L(a.biz, lang)}</p>
                <p className="text-xs text-muted-foreground">{a.places.map((p) => t(lang, PL[p])).join(" · ")}</p>
              </div>
              <span className="text-sm text-muted-foreground">{t(lang, "viewsClicks", { v: money(a.views, lang), c: money(a.clicks, lang) })}</span>
              <Badge variant={a.active ? "upcoming" : "finished"}>{a.active ? t(lang, "active") : t(lang, "paused")}</Badge>
              <div className="flex flex-wrap gap-1">
                <CopyButton size="sm" variant="outline" text={report} label={t(lang, "report")} doneLabel={t(lang, "reportCopied")} />
                <Link href={`/dashboard/ads?edit=${a.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  {t(lang, "edit")}
                </Link>
                <ToggleAdButton id={a.id} label={a.active ? t(lang, "pause") : t(lang, "resume")} />
                <DeleteAdButton id={a.id} label={t(lang, "del")} confirmText={`${t(lang, "del")}?`} />
              </div>
            </div>
          );
        })}
      </div>
      <AdForm key={editing?.id ?? "new"} lang={lang} ad={editing} />
    </div>
  );
}
