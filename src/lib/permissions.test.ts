import { describe, expect, it } from "vitest";
import { makeEvent } from "../../test/factories";
import { can, ownOrgId, type Action } from "./permissions";
import type { Session } from "./types";

const admin: Session = { role: "admin", phone: "9800000000" };
const editor: Session = { role: "editor", phone: "9800000001" };
const orgA: Session = { role: "org", phone: "9800000002", orgId: "org-a" };
const orgB: Session = { role: "org", phone: "9800000003", orgId: "org-b" };

const ownEvent = makeEvent({ organizerId: "org-a" });

/** The table in permissions.ts. For event actions, "organizer" means the organizer that owns the event. */
const TABLE: [Action, admin: boolean, editor: boolean, organizer: boolean][] = [
  ["event:create", true, true, true],
  ["event:createForAnyOrg", true, true, false],
  ["event:viewAll", true, true, false],
  ["event:edit", true, true, true],
  ["event:delete", true, false, true],
  ["organizer:verify", true, true, false],
  ["ad:manage", true, false, false],
  ["team:manage", true, false, false],
];

describe("can", () => {
  it.each(TABLE)("%s → admin %s, editor %s, organizer %s", (action, a, e, o) => {
    expect(can(admin, action, ownEvent)).toBe(a);
    expect(can(editor, action, ownEvent)).toBe(e);
    expect(can(orgA, action, ownEvent)).toBe(o);
  });

  it("keeps organizers out of other organizers' events", () => {
    expect(can(orgB, "event:edit", ownEvent)).toBe(false);
    expect(can(orgB, "event:delete", ownEvent)).toBe(false);
  });

  it("lets editors edit any organizer's event, but not delete it", () => {
    const other = makeEvent({ organizerId: "org-z" });
    expect(can(editor, "event:edit", other)).toBe(true);
    expect(can(editor, "event:delete", other)).toBe(false);
  });

  it("refuses everything when logged out", () => {
    for (const [action] of TABLE) expect(can(null, action, ownEvent)).toBe(false);
  });

  it("refuses event actions when the event doesn't exist, even for admins", () => {
    expect(can(admin, "event:edit", null)).toBe(false);
    expect(can(admin, "event:delete", undefined)).toBe(false);
  });
});

describe("ownOrgId", () => {
  it("is the organizer's own id, and empty for staff", () => {
    expect(ownOrgId(orgA)).toBe("org-a");
    expect(ownOrgId(admin)).toBeUndefined();
    expect(ownOrgId(editor)).toBeUndefined();
  });
});
