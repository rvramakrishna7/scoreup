import { describe, expect, it } from "vitest";
import { getPersona } from "@/lib/personas/personas";
import { daysLeftText, dueItems, nextDueDate, shortDate } from "./dueDates";

// Fixed clock: 2026-12-19 12:00 IST (06:30 UTC). Days are IST calendar days.
const NOW = new Date("2026-12-19T06:30:00Z");

describe("nextDueDate", () => {
  it("later this month: day 25 is 2026-12-25, 6 days left (25 - 19)", () => {
    expect(nextDueDate(25, NOW)).toEqual({ date: "2026-12-25", daysLeft: 6 });
  });
  it("already past this month: day 12 is 2027-01-12, 24 days left (12 to the end of December + 12)", () => {
    expect(nextDueDate(12, NOW)).toEqual({ date: "2027-01-12", daysLeft: 24 });
  });
  it("today: day 19 is due today", () => {
    expect(nextDueDate(19, NOW)).toEqual({ date: "2026-12-19", daysLeft: 0 });
  });
  it("uses the IST date: 18:29 UTC on the 18th is still the 18th, 18:30 is the 19th", () => {
    expect(nextDueDate(19, new Date("2026-12-18T18:29:00Z"))).toEqual({ date: "2026-12-19", daysLeft: 1 });
    expect(nextDueDate(19, new Date("2026-12-18T18:30:00Z"))).toEqual({ date: "2026-12-19", daysLeft: 0 });
  });
  it("a due day past the month's end moves to its last day (31 in February 2027 is the 28th)", () => {
    expect(nextDueDate(31, new Date("2027-02-01T06:30:00Z"))).toEqual({ date: "2027-02-28", daysLeft: 27 });
  });
  it("rejects a day outside 1 to 31", () => {
    expect(() => nextDueDate(0, NOW)).toThrow(RangeError);
    expect(() => nextDueDate(32, NOW)).toThrow(RangeError);
  });
});

describe("daysLeftText and shortDate", () => {
  it("says Due today, 1 day left, n days left", () => {
    expect([0, 1, 6].map(daysLeftText)).toEqual(["Due today", "1 day left", "6 days left"]);
  });
  it("formats 2027-01-12 as 12 Jan", () => {
    expect(shortDate("2027-01-12")).toBe("12 Jan");
  });
});

describe("dueItems", () => {
  it("P2 Ananya: cards on the 12th and 25th, EMI on the 5th, soonest first", () => {
    // 25 Dec: 6 days; 5 Jan: 12 + 5 = 17 days; 12 Jan: 24 days.
    expect(dueItems(getPersona("P2"), NOW).map((d) => [d.id, d.date, d.daysLeft])).toEqual([
      ["p2-c2", "2026-12-25", 6],
      ["p2-emi", "2027-01-05", 17],
      ["p2-c1", "2027-01-12", 24],
    ]);
  });
  it("names the EMI with its lender", () => {
    const emi = dueItems(getPersona("P2"), NOW).find((d) => d.kind === "emi")!;
    expect(emi.name).toBe("Home loan EMI · Sample Housing Finance (mock)");
  });
});
