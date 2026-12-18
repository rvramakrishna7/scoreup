import { describe, expect, it } from "vitest";
import { defaultAssumptions } from "@/config/assumptions";
import { repriceOffer, switchOffer } from "./reprice";

const ananya = { ...defaultAssumptions, currentRate: 7.9 };

describe("repriceOffer (F3 nudge)", () => {
  it("Ananya 735 → 752: 750 to 799 at 7.4%, ₹3,68,852 and ₹1,537 a month", () => {
    const o = repriceOffer(752, 735, ananya)!;
    expect(o.fromBand.id).toBe("700-749");
    expect(o.toBand.id).toBe("750-799");
    expect(o.currentRate).toBe(7.9);
    expect(o.possibleRate).toBe(7.4);
    expect(Math.round(o.saving.totalInterestDiff)).toBe(3_68_852);
    expect(Math.round(o.saving.emiDiff)).toBe(1_537);
  });

  it("no offer without a band cross", () => {
    expect(repriceOffer(735, 735, ananya)).toBeNull();
    expect(repriceOffer(745, 735, ananya)).toBeNull();
  });

  it("no offer when the loan rate is already at or below the new band rate", () => {
    expect(repriceOffer(752, 735, { ...ananya, currentRate: 7.3 })).toBeNull();
  });

  it("into 800+ and across two bands", () => {
    expect(repriceOffer(805, 760, { ...ananya, currentRate: 7.4 })?.possibleRate).toBe(7.15);
    const rohit = { ...defaultAssumptions, loanAmount: 45_00_000, tenureYears: 18, currentRate: 8.6 };
    const o = repriceOffer(752, 680, rohit)!;
    expect(o.fromBand.id).toBe("650-699");
    expect(o.toBand.id).toBe("750-799");
    expect(o.possibleRate).toBe(7.4);
  });

  it("an own rate between the two band rates counts from the own rate", () => {
    const o = repriceOffer(752, 735, { ...ananya, currentRate: 7.6 })!;
    expect(o.currentRate).toBe(7.6);
    expect(Math.round(o.saving.totalInterestDiff)).toBeLessThan(3_68_852);
  });

  it("an empty own rate means the rate of the starting band", () => {
    expect(repriceOffer(752, 735, { ...ananya, currentRate: null })?.currentRate).toBe(7.9);
  });
});

describe("switchOffer (F3 switch card)", () => {
  it("7.9% → 7.25% on ₹50L over 20 years: ₹4,78,215 before fees", () => {
    const o = switchOffer(ananya, 735)!;
    expect(o.switchRate).toBe(7.25);
    expect(Math.round(o.saving.totalInterestDiff)).toBe(4_78_215);
  });

  it("no offer when the switch rate is not lower", () => {
    expect(switchOffer({ ...ananya, switchRate: 8 }, 735)).toBeNull();
  });
});
