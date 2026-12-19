import { describe, expect, it } from "vitest";
import { addDays, istToday } from "./dates";

// IST is UTC+05:30, so the IST day changes at 18:30:00.000 UTC on the day before.
describe("istToday", () => {
  it("is still the 18th one millisecond before midnight IST", () => {
    expect(istToday(new Date("2026-12-18T18:29:59.999Z"))).toBe("2026-12-18");
  });
  it("is the 19th at midnight IST, while UTC is still the 18th", () => {
    expect(istToday(new Date("2026-12-18T18:30:00.000Z"))).toBe("2026-12-19");
  });
  it("crosses the year at 18:30 UTC on 31 December", () => {
    expect(istToday(new Date("2026-12-31T18:30:00.000Z"))).toBe("2027-01-01");
  });
});

describe("addDays", () => {
  it("goes back across a month end: 30-day range ending 2026-12-19 starts 29 days earlier", () => {
    // December 19 - 19 days = November 30; 10 more days back = November 20.
    expect(addDays("2026-12-19", -29)).toBe("2026-11-20");
  });
  it("goes forward across a year end", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});
