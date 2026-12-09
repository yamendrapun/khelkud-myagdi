import { notFound } from "next/navigation";
import { EventForm } from "@/components/event-form";
import { getLang, requireSession } from "@/lib/auth";
import { getData } from "@/lib/db";
import { L } from "@/lib/i18n";
import { can, ownOrgId } from "@/lib/permissions";

export default async function EditEvent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireSession();
  const lang = await getLang();
  const d = await getData();
  const e = d.events.find((x) => x.id === Number(id)) ?? null;
  // Organizers can only open their own events.
  if (!e || !can(s, "event:edit", e)) notFound();
  const anyOrg = can(s, "event:createForAnyOrg");
  const organizers = anyOrg ? d.organizers.map((o) => ({ id: o.id, name: L(o.name, lang) })) : undefined;
  const own = ownOrgId(s);
  return <EventForm lang={lang} event={e} places={d.places} organizers={organizers} previewOrgs={anyOrg ? d.organizers : d.organizers.filter((o) => o.id === own)} ownOrgId={own} />;
}
