import { notFound } from "next/navigation";
import { AddStaffForm, StaffControls } from "@/components/team-bits";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getLang, ownerPhones, requireSession } from "@/lib/auth";
import { num } from "@/lib/dates";
import { getData } from "@/lib/db";
import { L, t } from "@/lib/i18n";
import { can } from "@/lib/permissions";

export default async function TeamPage() {
  const s = await requireSession();
  if (!can(s, "team:manage")) notFound();
  const lang = await getLang();
  const d = await getData();
  const staff = [...(d.staff ?? [])].sort((a, b) => a.role.localeCompare(b.role) || a.name.en.localeCompare(b.name.en));
  const you = (phone: string) => (phone === s.phone ? ` (${t(lang, "teamYou")})` : "");

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{t(lang, "teamAdd")}</CardTitle>
          <CardDescription>{t(lang, "teamSub")}</CardDescription>
        </CardHeader>
        <CardContent>
          <AddStaffForm lang={lang} />
        </CardContent>
      </Card>

      <div className="overflow-hidden rounded-lg border bg-card">
        {ownerPhones().map((phone) => (
          <div key={phone} className="flex flex-wrap items-center gap-3 border-b p-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {num(phone, lang)}
                {you(phone)}
              </p>
              <p className="text-xs text-muted-foreground">{t(lang, "teamOwnerNote")}</p>
            </div>
            <Badge variant="upcoming">{t(lang, "roleOwner")}</Badge>
          </div>
        ))}
        {staff.map((m) => (
          <div key={m.phone} className="flex flex-wrap items-center gap-3 border-b p-3 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {L(m.name, lang)}
                {you(m.phone)}
              </p>
              <p className="text-xs text-muted-foreground">{num(m.phone, lang)}</p>
            </div>
            {m.phone === s.phone ? <Badge variant="finished">{t(lang, m.role === "admin" ? "roleAdmin" : "roleEditor")}</Badge> : <StaffControls lang={lang} member={m} />}
          </div>
        ))}
        {staff.length === 0 ? <p className="p-4 text-sm text-muted-foreground">{t(lang, "teamEmpty")}</p> : null}
      </div>
    </div>
  );
}
