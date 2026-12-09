import { notFound } from "next/navigation";
import { EventForm } from "@/components/event-form";
import { getLang, requireSession } from "@/lib/auth";
import { getData } from "@/lib/db";
import { L } from "@/lib/i18n";
import { canManage } from "@/lib/queries";

export default async function EditEvent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireSession();
  const lang = await getLang();
  const d = await getData();
  const e = d.events.find((x) => x.id === Number(id)) ?? null;
  // Organizers can only open their own events.
  if (!canManage(s, e) || !e) notFound();
  const organizers = s.role === "admin" ? d.organizers.map((o) => ({ id: o.id, name: L(o.name, lang) })) : undefined;
  return <EventForm lang={lang} event={e} places={d.places} organizers={organizers} previewOrgs={s.role === "admin" ? d.organizers : d.organizers.filter((o) => o.id === s.orgId)} ownOrgId={s.role === "org" ? s.orgId : undefined} />;
}
