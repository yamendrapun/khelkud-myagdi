import { EventForm } from "@/components/event-form";
import { getLang, requireSession } from "@/lib/auth";
import { getData } from "@/lib/db";
import { L } from "@/lib/i18n";
import { can, ownOrgId } from "@/lib/permissions";

export default async function NewEvent() {
  const s = await requireSession();
  const lang = await getLang();
  const d = await getData();
  const anyOrg = can(s, "event:createForAnyOrg");
  const organizers = anyOrg ? d.organizers.map((o) => ({ id: o.id, name: L(o.name, lang) })) : undefined;
  const own = ownOrgId(s);
  return <EventForm lang={lang} places={d.places} organizers={organizers} previewOrgs={anyOrg ? d.organizers : d.organizers.filter((o) => o.id === own)} ownOrgId={own} />;
}
