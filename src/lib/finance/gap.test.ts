import { describe, expect, it } from "vitest";
import { defaultAssumptions as a } from "@/config/assumptions";
import { rupeeGap } from "./gap";

describe("rupeeGap", () => {
  it("Ananya 735: 7.9% → 7.4%, ₹3,68,852 over 20 years", () => {
    const g = rupeeGap(735, a);
    expect(g.band.id).toBe("700-749");
    expect(g.next?.id).toBe("750-799");
    expect(g.pointsToNext).toBe(15);
    expect(g.currentRate).toBe(7.9);
    expect(g.nextRate).toBe(7.4);
    expect(Math.round(g.saving!.totalInterestDiff)).toBe(3_68_852);
    expect(Math.round(g.saving!.emiDiff)).toBe(1_537);
  });

  it("uses the user's own rate when set", () => {
    expect(rupeeGap(735, { ...a, currentRate: 8.1 }).currentRate).toBe(8.1);
  });

  it("has no saving in the top band", () => {
    const g = rupeeGap(812, a);
    expect(g.next).toBeNull();
    expect(g.nextRate).toBeNull();
    expect(g.saving).toBeNull();
  });

  it("works with a tenure in half years", () => {
    expect(rupeeGap(735, { ...a, tenureYears: 12.5 }).saving).not.toBeNull();
  });
});
