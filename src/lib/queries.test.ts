import { describe, expect, it } from "vitest";
import { makeEvent, playedBracket } from "../../test/factories";
import { canManage, finalHidden, publicBracket, regOpen, sortByDate } from "./queries";

// Event runs 10–12 Dec; registration closes 8 Dec.
const event = () => makeEvent({ regDeadline: "2026-12-08", bracket: playedBracket() });

describe("regOpen", () => {
  it("is open up to and including the deadline", () => {
    expect(regOpen(event(), "2026-12-08")).toBe(true);
    expect(regOpen(event(), "2026-12-09")).toBe(false);
  });

  it("is closed when there is no deadline", () => {
    expect(regOpen(makeEvent(), "2026-12-01")).toBe(false);
  });
});

describe("publicBracket", () => {
  it("hides the tie sheet while registration is open", () => {
    expect(publicBracket(event(), "2026-12-08")).toBeUndefined();
  });

  it("hides the final's score and winner until the event finishes, keeping its date and time", () => {
    const e = event();
    const b = publicBracket(e, "2026-12-11")!;
    expect(b.res[1][0]).toEqual({ date: "2026-12-12", time: "15:00" });
    expect(b.res[0]).toEqual(e.bracket!.res[0]); // earlier rounds stay visible
    expect(e.bracket!.res[1][0].w).toBe(1); // the stored bracket isn't changed
    expect(finalHidden(e, "2026-12-11")).toBe(true);
  });

  it("shows everything once the event has finished", () => {
    const e = event();
    expect(publicBracket(e, "2026-12-13")).toBe(e.bracket);
    expect(finalHidden(e, "2026-12-13")).toBe(false);
  });

  it("doesn't hide a final that hasn't been played", () => {
    const e = event();
    e.bracket!.res[1] = [{ date: "2026-12-12" }];
    expect(publicBracket(e, "2026-12-11")).toBe(e.bracket);
    expect(finalHidden(e, "2026-12-11")).toBe(false);
  });

  it("returns nothing for an event without a tie sheet", () => {
    expect(publicBracket(makeEvent(), "2026-12-13")).toBeUndefined();
  });
});

describe("canManage", () => {
  const e = makeEvent({ organizerId: "org-a" });

  it("lets admins manage any event", () => {
    expect(canManage({ role: "admin", phone: "9800000000" }, e)).toBe(true);
  });

  it("lets organizers manage only their own events", () => {
    expect(canManage({ role: "org", phone: "9800000001", orgId: "org-a" }, e)).toBe(true);
    expect(canManage({ role: "org", phone: "9800000002", orgId: "org-b" }, e)).toBe(false);
  });

  it("refuses when logged out or the event doesn't exist", () => {
    expect(canManage(null, e)).toBe(false);
    expect(canManage({ role: "admin", phone: "9800000000" }, null)).toBe(false);
  });
});

describe("sortByDate", () => {
  it("sorts by start date, then id, without changing the input", () => {
    const list = [makeEvent({ id: 3, start: "2027-01-01" }), makeEvent({ id: 2, start: "2026-12-01" }), makeEvent({ id: 1, start: "2026-12-01" })];
    expect(sortByDate(list).map((e) => e.id)).toEqual([1, 2, 3]);
    expect(list.map((e) => e.id)).toEqual([3, 2, 1]);
  });
});
