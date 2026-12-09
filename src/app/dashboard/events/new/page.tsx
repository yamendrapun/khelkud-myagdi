import { EventForm } from "@/components/event-form";
import { getLang, requireSession } from "@/lib/auth";
import { getData } from "@/lib/db";
import { L } from "@/lib/i18n";

export default async function NewEvent() {
  const s = await requireSession();
  const lang = await getLang();
  const d = await getData();
  const organizers = s.role === "admin" ? d.organizers.map((o) => ({ id: o.id, name: L(o.name, lang) })) : undefined;
  return <EventForm lang={lang} places={d.places} organizers={organizers} previewOrgs={s.role === "admin" ? d.organizers : d.organizers.filter((o) => o.id === s.orgId)} ownOrgId={s.role === "org" ? s.orgId : undefined} />;
}
