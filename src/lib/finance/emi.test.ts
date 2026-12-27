import { describe, expect, it } from "vitest";
import { emi } from "./emi";
import { saving } from "./savings";

// Golden numbers: ₹50,00,000 over 240 months (PRD F2, SPEC section 7, Sure CIBIL blog).
const P = 50_00_000;
const N = 240;

describe("emi", () => {
  it("matches the standard formula to the rupee", () => {
    expect(Math.round(emi(P, 7.9, N))).toBe(41_511);
    expect(Math.round(emi(P, 7.15, N))).toBe(39_216);
  });

  it("splits the principal evenly at 0%", () => {
    expect(emi(1_20_000, 0, 12)).toBe(10_000);
  });

  it("stays accurate for tiny positive rates", () => {
    expect(emi(P, 1e-12, N)).toBeCloseTo(P / N, 2);
    expect(Number.isFinite(emi(P, 1e-15, N))).toBe(true);
    expect(emi(P, 1e-15, N)).toBeCloseTo(P / N, 2);
  });

  it("rejects inputs that have no EMI", () => {
    expect(() => emi(0, 7.9, N)).toThrow();
    expect(() => emi(P, -1, N)).toThrow();
    expect(() => emi(P, 7.9, 0)).toThrow();
    expect(() => emi(P, 7.9, 12.5)).toThrow();
    expect(() => emi(Number.NaN, 7.9, N)).toThrow();
  });
});

describe("saving", () => {
  // PRD golden numbers v0.8: 8.65% EMI 43,867.01, 8.15% EMI 42,289.97, 8.00% EMI 41,822.00.
  it("gives the monthly and total difference between two rates", () => {
    const s = saving(P, 8.65, 8.15, N);
    expect(Math.round(s.emiDiff)).toBe(1_577); // 43,867.01 − 42,289.97 = 1,577.04
    expect(Math.round(s.totalInterestDiff)).toBe(3_78_490); // 1,577.04 × 240 = 3,78,489.66
  });

  it("gives the switch-rate saving", () => {
    // (43,867.01 − 41,822.00) × 240 = 2,045.01 × 240 = 4,90,802.37
    expect(Math.round(saving(P, 8.65, 8, N).totalInterestDiff)).toBe(4_90_802);
  });

  it("is zero for the same rate and negative for a higher rate", () => {
    expect(saving(P, 7.9, 7.9, N)).toEqual({ emiDiff: 0, totalInterestDiff: 0 });
    expect(saving(P, 7.4, 7.9, N).totalInterestDiff).toBeLessThan(0);
  });

  it("passes on invalid inputs as errors", () => {
    expect(() => saving(0, 7.9, 7.4, N)).toThrow();
    expect(() => saving(P, 7.9, -1, N)).toThrow();
    expect(() => saving(P, 7.9, 7.4, 147.6)).toThrow();
  });
});
