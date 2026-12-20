import { describe, expect, it } from "vitest";
import { defaultAssumptions } from "@/config/assumptions";
import { repriceOffer, switchOffer } from "./reprice";

// Ananya's loan: 6.00 + 2.65 = 8.65% (PRD section 4, v0.8).
const ananya = { ...defaultAssumptions, currentSpread: 2.65 };

describe("repriceOffer (F3 nudge)", () => {
  // EMI 8.65% 43,867.01 − 8.15% 42,289.97 = 1,577.04 a month; × 240 = 3,78,489.66
  it("Ananya 735 → 752: 750 to 799 at 8.15%, ₹3,78,490 and ₹1,577 a month", () => {
    const o = repriceOffer(752, 735, ananya)!;
    expect(o.fromBand.id).toBe("700-749");
    expect(o.toBand.id).toBe("750-799");
    expect(o.currentRate).toBe(8.65);
    expect(o.possibleRate).toBe(8.15);
    expect(Math.round(o.saving.totalInterestDiff)).toBe(3_78_490);
    expect(Math.round(o.saving.emiDiff)).toBe(1_577);
  });

  it("no offer without a band cross", () => {
    expect(repriceOffer(735, 735, ananya)).toBeNull();
    expect(repriceOffer(745, 735, ananya)).toBeNull();
  });

  it("no offer when the loan rate is already at or below the new band rate", () => {
    expect(repriceOffer(752, 735, { ...ananya, currentSpread: 2.05 })).toBeNull();
  });

  it("into 800+ and across two bands", () => {
    // 800+: 6.00 + 1.90 = 7.90%
    expect(repriceOffer(805, 760, { ...ananya, currentSpread: 2.15 })?.possibleRate).toBe(7.9);
    // Rohit: 6.00 + 3.35 = 9.35%
    const rohit = { ...defaultAssumptions, loanAmount: 45_00_000, tenureYears: 18, currentSpread: 3.35 };
    const o = repriceOffer(752, 680, rohit)!;
    expect(o.fromBand.id).toBe("650-699");
    expect(o.toBand.id).toBe("750-799");
    expect(o.currentRate).toBe(9.35);
    expect(o.possibleRate).toBe(8.15);
  });

  it("an own rate between the two band rates counts from the own rate", () => {
    const o = repriceOffer(752, 735, { ...ananya, currentSpread: 2.35 })!;
    expect(o.currentRate).toBe(8.35);
    expect(Math.round(o.saving.totalInterestDiff)).toBeLessThan(3_78_490);
  });

  it("an empty own spread means the rate of the starting band", () => {
    expect(repriceOffer(752, 735, { ...ananya, currentSpread: null })?.currentRate).toBe(8.65);
  });
});

describe("switchOffer (F3 switch card, Sure partner lender)", () => {
  // EMI 8.65% 43,867.01 − 8.00% 41,822.00 = 2,045.01 a month; × 240 = 4,90,802.37
  it("8.65% → 8.00% on ₹50L over 20 years: ₹4,90,802 before fees, spread 2.65% → 2.00%", () => {
    const o = switchOffer(ananya, 735)!;
    expect(o.currentRate).toBe(8.65);
    expect(o.switchRate).toBe(8);
    expect(o.yourSpread).toBe(2.65);
    expect(o.partnerSpread).toBe(2);
    expect(Math.round(o.saving.totalInterestDiff)).toBe(4_90_802);
  });

  it("with no own spread, uses the starting band's spread", () => {
    expect(switchOffer({ ...ananya, currentSpread: null }, 735)?.yourSpread).toBe(2.65);
  });

  it("no offer when the partner rate is not lower", () => {
    expect(switchOffer({ ...ananya, switchSpread: 2.65 }, 735)).toBeNull();
  });
});
