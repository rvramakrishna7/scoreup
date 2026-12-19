import { describe, expect, it } from "vitest";
import { defaultAssumptions } from "@/config/assumptions";
import { disputeOutcome } from "./dispute";

// PRD F5 step 3: estimated score after the fix (+25, SPEC section 7) and its rupee effect via F2.
// Rupee golden (SPEC): ₹50L over 240 months, 6.00 + 2.65 = 8.65% (700 to 749) vs 6.00 + 2.15 = 8.15% (750 to 799): EMI 43,867.01 − 42,289.97 = 1,577.04 × 240 = ₹3,78,490.

describe("disputeOutcome", () => {
  it("P3 Farhan 728: 728 + 25 = 753 crosses into 750 to 799, ₹3,78,490 less interest (golden)", () => {
    const o = disputeOutcome(728, defaultAssumptions);
    expect(o.gain).toBe(25);
    expect(o.after).toBe(753);
    expect(o.kind).toBe("crossed");
    if (o.kind !== "crossed") return;
    expect(o.band.label).toBe("750 to 799");
    expect(Math.round(o.saving)).toBe(3_78_490);
  });

  it("no band cross: 710 + 25 = 735 stays in 700 to 749; 750 − 735 = 15 more points reach 750 to 799 (same ₹3,78,490)", () => {
    const o = disputeOutcome(710, defaultAssumptions);
    expect(o.after).toBe(735);
    expect(o.kind).toBe("same-band");
    if (o.kind !== "same-band") return;
    expect(o.band.label).toBe("700 to 749");
    expect(o.pointsMore).toBe(15);
    expect(o.next.label).toBe("750 to 799");
    expect(Math.round(o.saving)).toBe(3_78_490);
  });

  it("P3's own loan (picking P3 sets ₹38L, 15 years, 6.00 + 2.65 = 8.65%): EMI 37,754.97 vs 36,644.60 (8.15%) = 1,110.37 × 180 = ₹1,99,866", () => {
    const o = disputeOutcome(728, { ...defaultAssumptions, loanAmount: 38_00_000, tenureYears: 15, currentSpread: 2.65 });
    expect(o.kind === "crossed" && Math.round(o.saving)).toBe(1_99_866);
  });

  it("boundary: 725 + 25 = 750 is exactly the band minimum, so it crosses", () => {
    expect(disputeOutcome(725, defaultAssumptions).kind).toBe("crossed");
  });

  it("top band: 820 + 25 = 845 has no next band and no rupee line", () => {
    expect(disputeOutcome(820, defaultAssumptions)).toEqual({ kind: "none", gain: 25, after: 845 });
  });

  it("no rupee line when the next band's rate is not lower than the loan's rate (loan at 6.00 + 1.00 = 7.00%)", () => {
    expect(disputeOutcome(710, { ...defaultAssumptions, currentSpread: 1 }).kind).toBe("none");
  });

  it("caps at the 900 score maximum: 890 + 25 → 900", () => {
    expect(disputeOutcome(890, defaultAssumptions).after).toBe(900);
  });
});
