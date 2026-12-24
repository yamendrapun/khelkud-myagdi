import { describe, expect, it } from "vitest";
import {
  adToBs,
  bsStr,
  bsYearOf,
  dateMain,
  daysUntil,
  fmtTime,
  isDate,
  isTime,
  money,
  num,
  regDaysLeft,
  shortDate,
  statusOf,
  toMs,
  todayIso,
} from "./dates";

describe("adToBs (Bikram Sambat)", () => {
  it.each([
    ["2026-04-14", { y: 2083, m: 0, d: 1 }], // Baisakh 1, 2083 (new year)
    ["2026-04-13", { y: 2082, m: 11, d: 30 }], // last day of Chaitra 2082
    ["2026-11-17", { y: 2083, m: 7, d: 1 }], // Mangsir 1
    ["2026-12-30", { y: 2083, m: 8, d: 15 }], // Poush 15
    ["2027-01-15", { y: 2083, m: 9, d: 1 }], // Magh 1 (Maghe Sankranti)
    ["2027-04-13", { y: 2083, m: 11, d: 30 }], // last day of Chaitra 2083
    ["2027-04-14", { y: 2084, m: 0, d: 1 }], // Baisakh 1, 2084 (new year)
    ["2027-06-14", { y: 2084, m: 1, d: 31 }], // Jestha 31
    ["2028-01-14", { y: 2084, m: 9, d: 1 }], // Magh 1
    ["2028-04-12", { y: 2084, m: 11, d: 30 }], // last day of Chaitra 2084
  ])("converts %s", (ad, bs) => {
    expect(adToBs(toMs(ad))).toEqual(bs);
  });

  it("returns null outside the years in the table", () => {
    expect(adToBs(toMs("2025-04-13"))).toBeNull(); // before 2082
    expect(adToBs(toMs("2028-04-13"))).toBeNull(); // 2085 is not added yet
  });
});

describe("isDate and isTime", () => {
  it("accept only real dates and times", () => {
    expect(["2026-12-24", "2028-02-29"].every(isDate)).toBe(true);
    expect(["2026-99-99", "2026-02-30", "2027-02-29", "2026-1-1", "0000-00-00", ""].some(isDate)).toBe(false);
    expect(["00:00", "23:59"].every(isTime)).toBe(true);
    expect(["24:00", "10:60", "9:00", ""].some(isTime)).toBe(false);
  });
});

describe("bsYearOf", () => {
  it("uses the month table where it can", () => {
    expect(bsYearOf("2026-04-13")).toBe(2082); // last day of 2082
    expect(bsYearOf("2026-04-14")).toBe(2083); // Baisakh 1, 2083
    expect(bsYearOf("2027-01-06")).toBe(2083); // still Poush 2083 in AD 2027
  });

  it("estimates years outside the table from the AD date", () => {
    expect(bsYearOf("2024-12-01")).toBe(2081);
    expect(bsYearOf("2028-05-01")).toBe(2085);
    expect(bsYearOf("2029-01-10")).toBe(2085);
  });
});

describe("formatting", () => {
  it("writes BS dates in both languages", () => {
    expect(bsStr(toMs("2026-12-30"), "ne")).toBe("२०८३ पुस १५ गते");
    expect(bsStr(toMs("2026-12-30"), "en")).toBe("Poush 15, 2083");
    expect(bsStr(toMs("2026-12-30"), "en", false)).toBe("Poush 15");
  });

  it("shows a range within one BS month compactly in Nepali, and in AD in English", () => {
    const e = { start: "2026-12-30", end: "2027-01-06" };
    expect(dateMain(e, "ne")).toBe("२०८३ पुस १५–२२ गते");
    expect(dateMain(e, "en")).toBe("30 Dec 2026 – 6 Jan 2027");
  });

  it("shows a one-day event as a single date", () => {
    expect(dateMain({ start: "2027-01-02", end: "2027-01-02" }, "en")).toBe("2 Jan 2027");
    expect(dateMain({ start: "2027-01-02", end: "" }, "ne")).toBe("२०८३ पुस १८ गते");
  });

  it("falls back to AD when a date is outside the BS table", () => {
    expect(dateMain({ start: "2028-05-01", end: "2028-05-01" }, "ne")).toBe("1 May 2028");
  });

  it("writes short dates", () => {
    expect(shortDate("2026-12-30", "en")).toBe("30 Dec");
    expect(shortDate("2026-12-30", "ne")).toBe("पुस १५");
    expect(shortDate(undefined, "en")).toBe("");
  });

  it.each([
    ["10:00", "10:00 AM", "बिहान १०:०० बजे"],
    ["00:30", "12:30 AM", "राति १२:३० बजे"],
    ["12:00", "12:00 PM", "दिउँसो १२:०० बजे"],
    ["16:00", "4:00 PM", "बेलुका ४:०० बजे"],
    ["20:15", "8:15 PM", "राति ८:१५ बजे"],
  ])("formats %s", (hm, en, ne) => {
    expect(fmtTime(hm, "en")).toBe(en);
    expect(fmtTime(hm, "ne")).toBe(ne);
  });

  it("uses Devanagari digits and Nepali grouping for money", () => {
    expect(num(2083, "ne")).toBe("२०८३");
    expect(num(2083, "en")).toBe("2083");
    expect(money(105000, "en")).toBe("1,05,000");
    expect(money(105000, "ne")).toBe("१,०५,०००");
  });
});

describe("event status", () => {
  const e = { start: "2026-12-30", end: "2027-01-06" };

  it.each([
    ["2026-12-29", "upcoming"],
    ["2026-12-30", "live"],
    ["2027-01-06", "live"],
    ["2027-01-07", "finished"],
  ] as const)("on %s the event is %s", (today, status) => {
    expect(statusOf(e, today)).toBe(status);
  });

  it("treats a missing end date as a one-day event", () => {
    expect(statusOf({ start: "2026-12-30", end: "" }, "2026-12-31")).toBe("finished");
  });

  it("counts days until the start and until registration closes", () => {
    expect(daysUntil("2026-12-30", "2026-12-09")).toBe(21);
    expect(regDaysLeft({ regDeadline: "2026-12-29" }, "2026-12-29")).toBe(0); // last day today
    expect(regDaysLeft({ regDeadline: "2026-12-29" }, "2026-12-30")).toBe(-1); // closed
    expect(regDaysLeft({}, "2026-12-30")).toBeNull();
  });

  it("uses Nepal time (UTC+5:45) for today", () => {
    expect(todayIso(new Date("2026-12-31T18:14:00Z"))).toBe("2026-12-31"); // 23:59 in Kathmandu
    expect(todayIso(new Date("2026-12-31T18:15:00Z"))).toBe("2027-01-01"); // 00:00 in Kathmandu
  });
});
