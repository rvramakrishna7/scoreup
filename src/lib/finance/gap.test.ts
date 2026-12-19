import { describe, expect, it } from "vitest";
import { defaultAssumptions as a } from "@/config/assumptions";
import { rupeeGap } from "./gap";

const total = (x: ReturnType<typeof rupeeGap>) => Math.round(x.saving!.totalInterestDiff);

// Golden numbers (PRD F2 v0.8), standard EMI on ₹50,00,000 over 240 months:
// 700-749 = 6.00 + 2.65 = 8.65% → EMI 43,867.01; 750-799 = 6.00 + 2.15 = 8.15% → EMI 42,289.97.
// Difference 1,577.04 a month (₹1,577); × 240 = 3,78,489.66 (₹3,78,490).
describe("rupeeGap", () => {
  it("Ananya 735: 8.65% → 8.15%, ₹3,78,490 over 20 years", () => {
    const g = rupeeGap(735, a);
    expect(g.band.id).toBe("700-749");
    expect(g.next?.id).toBe("750-799");
    expect(g.pointsToNext).toBe(15);
    expect(g.currentRate).toBe(8.65);
    expect(g.bandRate).toBe(8.65);
    expect(g.nextRate).toBe(8.15);
    expect(g.aboveBandRate).toBe(false);
    expect(total(g)).toBe(3_78_490);
    expect(Math.round(g.saving!.emiDiff)).toBe(1_577);
  });

  it("a rate above the band rate is flagged but not counted as the score's effect", () => {
    // own spread 3.50: 6.00 + 3.50 = 9.50%
    const g = rupeeGap(735, { ...a, currentSpread: 3.5 });
    expect(g.currentRate).toBe(9.5);
    expect(g.aboveBandRate).toBe(true);
    expect(total(g)).toBe(3_78_490);
  });

  it("a rate between the next band rate and the band rate counts from the user's rate", () => {
    // own spread 2.35: 8.35%, between 8.15% and 8.65%
    const g = rupeeGap(735, { ...a, currentSpread: 2.35 });
    expect(g.aboveBandRate).toBe(false);
    expect(total(g)).toBeLessThan(3_78_490);
    expect(total(g)).toBeGreaterThan(0);
  });

  it("no saving when the user's rate is already at or below the next band rate", () => {
    expect(rupeeGap(735, { ...a, currentSpread: 2.15 }).saving).toBeNull();
    expect(rupeeGap(735, { ...a, currentSpread: 1.75 }).saving).toBeNull();
  });

  it("no saving when the next band's rate is not lower", () => {
    const edited = { ...a, bandSpreads: { ...a.bandSpreads, "750-799": 2.75 } };
    expect(rupeeGap(735, edited).saving).toBeNull();
  });

  it("has no next band or saving in the top band, and flags a high own rate", () => {
    const g = rupeeGap(812, { ...a, currentSpread: 3 });
    expect(g.next).toBeNull();
    expect(g.nextRate).toBeNull();
    expect(g.saving).toBeNull();
    expect(g.aboveBandRate).toBe(true);
  });

  it("follows the repo rate: at 6.50% the rates are 9.15% → 8.65%", () => {
    const g = rupeeGap(735, { ...a, repoRate: 6.5 });
    expect(g.currentRate).toBe(9.15);
    expect(g.nextRate).toBe(8.65);
  });

  it("works with a tenure in half years", () => {
    expect(rupeeGap(735, { ...a, tenureYears: 12.5 }).saving).not.toBeNull();
  });
});
