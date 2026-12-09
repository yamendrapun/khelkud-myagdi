import type { Data, EventItem, Session } from "./types";

/**
 * Everything a logged-in person can do, in one place.
 *
 * | Action                     | Admin | Editor | Organizer  |
 * |----------------------------|-------|--------|------------|
 * | event:create               | yes   | yes    | yes (own)  |
 * | event:createForAnyOrg      | yes   | yes    | no         |
 * | event:viewAll              | yes   | yes    | no         |
 * | event:edit (incl. tie sheets, scores, awards) | yes | yes | own only |
 * | event:delete               | yes   | no     | own only   |
 * | organizer:verify           | yes   | yes    | no         |
 * | ad:manage                  | yes   | no     | no         |
 * | team:manage                | yes   | no     | no         |
 *
 * Pages use this to show or hide things; server actions call it again before every change.
 */
export type Action =
  | "event:create"
  | "event:createForAnyOrg"
  | "event:viewAll"
  | "event:edit"
  | "event:delete"
  | "organizer:verify"
  | "ad:manage"
  | "team:manage";

/** Actions that are about one event; they need the event to decide. */
const EVENT_SCOPED: ReadonlySet<Action> = new Set(["event:edit", "event:delete"]);

const EDITOR_CAN: ReadonlySet<Action> = new Set(["event:create", "event:createForAnyOrg", "event:viewAll", "event:edit", "organizer:verify"]);
const ORG_CAN: ReadonlySet<Action> = new Set(["event:create", "event:edit", "event:delete"]);

export function can(s: Session | null, action: Action, event?: EventItem | null): boolean {
  if (!s) return false;
  if (EVENT_SCOPED.has(action) && !event) return false;
  switch (s.role) {
    case "admin":
      return true;
    case "editor":
      return EDITOR_CAN.has(action);
    case "org":
      return ORG_CAN.has(action) && (!EVENT_SCOPED.has(action) || event!.organizerId === s.orgId);
  }
}

/** The organizer a new event belongs to when its creator can't choose one (organizers create for themselves). */
export const ownOrgId = (s: Session) => (s.role === "org" ? s.orgId : undefined);

/**
 * The session a phone number gets at login, or null when it isn't known yet (it can then register as an organizer).
 * Order of precedence: owners (the ADMIN_PHONES setting), then team members added in the dashboard, then organizers.
 */
export function sessionForPhone(d: Pick<Data, "staff" | "organizers">, phone: string, owners: string[]): Session | null {
  if (owners.includes(phone)) return { role: "admin", phone };
  const staff = d.staff?.find((m) => m.phone === phone);
  if (staff) return { role: staff.role, phone };
  const org = d.organizers.find((o) => o.phone === phone);
  if (org) return { role: "org", phone, orgId: org.id };
  return null;
}

/** True when a session still matches what the data says about that phone number (a demoted or removed person is logged out). */
export const sessionStillValid = (d: Pick<Data, "staff" | "organizers">, s: Session, owners: string[]) => {
  const now = sessionForPhone(d, s.phone, owners);
  return !!now && now.role === s.role && (now.role !== "org" || (s.role === "org" && now.orgId === s.orgId));
};
