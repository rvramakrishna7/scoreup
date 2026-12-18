import { describe, expect, it } from "vitest";
import { defaultAssumptions as a } from "@/config/assumptions";
import { rupeeGap } from "./gap";

const total = (x: ReturnType<typeof rupeeGap>) => Math.round(x.saving!.totalInterestDiff);

describe("rupeeGap", () => {
  it("Ananya 735: 7.9% → 7.4%, ₹3,68,852 over 20 years", () => {
    const g = rupeeGap(735, a);
    expect(g.band.id).toBe("700-749");
    expect(g.next?.id).toBe("750-799");
    expect(g.pointsToNext).toBe(15);
    expect(g.currentRate).toBe(7.9);
    expect(g.bandRate).toBe(7.9);
    expect(g.nextRate).toBe(7.4);
    expect(g.aboveBandRate).toBe(false);
    expect(total(g)).toBe(3_68_852);
    expect(Math.round(g.saving!.emiDiff)).toBe(1_537);
  });

  it("a rate above the band rate is flagged but not counted as the score's effect", () => {
    const g = rupeeGap(735, { ...a, currentRate: 9.5 });
    expect(g.currentRate).toBe(9.5);
    expect(g.aboveBandRate).toBe(true);
    expect(total(g)).toBe(3_68_852);
  });

  it("a rate between the next band rate and the band rate counts from the user's rate", () => {
    const g = rupeeGap(735, { ...a, currentRate: 7.6 });
    expect(g.aboveBandRate).toBe(false);
    expect(total(g)).toBeLessThan(3_68_852);
    expect(total(g)).toBeGreaterThan(0);
  });

  it("no saving when the user's rate is already at or below the next band rate", () => {
    expect(rupeeGap(735, { ...a, currentRate: 7.4 }).saving).toBeNull();
    expect(rupeeGap(735, { ...a, currentRate: 7.0 }).saving).toBeNull();
  });

  it("no saving when the next band's rate is not lower", () => {
    const edited = { ...a, bandRates: { ...a.bandRates, "750-799": 8.0 } };
    expect(rupeeGap(735, edited).saving).toBeNull();
  });

  it("has no next band or saving in the top band, and flags a high own rate", () => {
    const g = rupeeGap(812, { ...a, currentRate: 9 });
    expect(g.next).toBeNull();
    expect(g.nextRate).toBeNull();
    expect(g.saving).toBeNull();
    expect(g.aboveBandRate).toBe(true);
  });

  it("works with a tenure in half years", () => {
    expect(rupeeGap(735, { ...a, tenureYears: 12.5 }).saving).not.toBeNull();
  });
});
