import { DashTabs } from "@/components/dash-tabs";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { logout, logoutEverywhere } from "@/lib/actions";
import { getLang, requireSession } from "@/lib/auth";
import { getData } from "@/lib/db";
import { L, t } from "@/lib/i18n";
import { can } from "@/lib/permissions";

export const metadata = { robots: { index: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  const lang = await getLang();
  const d = await getData();
  const org = s.role === "org" ? d.organizers.find((o) => o.id === s.orgId) : null;
  const tabs = [
    { href: "/dashboard", label: t(lang, "tabOverview") },
    { href: "/dashboard/events", label: t(lang, "tabEvents") },
    ...(can(s, "ad:manage") ? [{ href: "/dashboard/ads", label: t(lang, "tabAds") }] : []),
    ...(can(s, "organizer:verify") ? [{ href: "/dashboard/organizers", label: t(lang, "tabOrgs") }] : []),
    ...(can(s, "team:manage") ? [{ href: "/dashboard/team", label: t(lang, "tabTeam") }] : []),
  ];
  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-secondary md:text-3xl">
            {org ? L(org.name, lang) : t(lang, s.role === "editor" ? "editorTitle" : "adminTitle")}
            {org?.verified ? <Icon name="verified" className="size-6 text-verified" /> : null}
          </h1>
          <p className="text-muted-foreground">{t(lang, s.role === "org" ? "orgDashSub" : s.role === "editor" ? "editorSub" : "adminSub")}</p>
        </div>
        <div className="flex gap-2">
          <form action={logoutEverywhere}>
            <Button variant="ghost" size="sm">
              {t(lang, "logoutAll")}
            </Button>
          </form>
          <form action={logout}>
            <Button variant="outline" size="sm">
              {t(lang, "logout")}
            </Button>
          </form>
        </div>
      </div>
      <DashTabs tabs={tabs} />
      <div className="mt-6">{children}</div>
    </div>
  );
}
