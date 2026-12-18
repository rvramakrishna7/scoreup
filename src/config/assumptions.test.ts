import { describe, expect, it } from "vitest";
import { defaultAssumptions, validateAssumptions } from "./assumptions";

describe("default assumptions (PRD F2 table)", () => {
  it("match the PRD", () => {
    expect(defaultAssumptions).toEqual({
      loanAmount: 50_00_000,
      tenureYears: 20,
      currentRate: null,
      repoRate: 5.25,
      bandRates: {
        "800+": 7.15,
        "750-799": 7.4,
        "700-749": 7.9,
        "650-699": 8.6,
        below650: 9.5,
      },
      switchRate: 7.25,
    });
  });

  it("are valid", () => {
    expect(validateAssumptions(defaultAssumptions)).toEqual({ ok: true, value: defaultAssumptions });
  });
});

describe("validateAssumptions", () => {
  const withField = (patch: Record<string, unknown>) => ({ ...defaultAssumptions, ...patch });
  const errorsFor = (input: unknown) => {
    const r = validateAssumptions(input);
    return r.ok ? {} : r.errors;
  };
  const band = (id: string, v: unknown) => ({ bandRates: { ...defaultAssumptions.bandRates, [id]: v } });

  it.each([
    ["empty loan", { loanAmount: "" }, "loanAmount", "Enter the loan amount"],
    ["whitespace loan", { loanAmount: "   " }, "loanAmount", "Enter the loan amount"],
    ["not a number", { loanAmount: "abc" }, "loanAmount", "Enter the loan amount"],
    ["hex text", { loanAmount: "0x10" }, "loanAmount", "Enter the loan amount"],
    ["exponent text", { loanAmount: "1e3" }, "loanAmount", "Enter the loan amount"],
    ["Infinity", { loanAmount: Number.POSITIVE_INFINITY }, "loanAmount", "Enter the loan amount"],
    ["negative loan", { loanAmount: -1 }, "loanAmount", "Loan amount must be more than 0"],
    ["zero loan", { loanAmount: 0 }, "loanAmount", "Loan amount must be more than 0"],
    ["paise in the loan", { loanAmount: 0.5 }, "loanAmount", "Enter the loan amount in whole rupees"],
    ["loan above ₹10 crore", { loanAmount: 1e20 }, "loanAmount", "Loan amount must be ₹10 crore or less"],
    ["tenure above 30 years", { tenureYears: 31 }, "tenureYears", "Tenure must be 30 years or less"],
    ["zero tenure", { tenureYears: 0 }, "tenureYears", "Tenure must be at least 1 month"],
    ["tiny tenure", { tenureYears: 0.01 }, "tenureYears", "Tenure must be at least 1 month"],
    ["tenure not in whole months", { tenureYears: "12.3" }, "tenureYears", "Tenure must be a whole number of months (e.g. 12.5 years)"],
    ["switch rate above 20%", { switchRate: 20.01 }, "switchRate", "The switch rate must be 20% or less"],
    ["negative repo rate", { repoRate: "-0.5" }, "repoRate", "The repo rate cannot be negative"],
    ["current rate above 20%", { currentRate: 25 }, "currentRate", "Your rate must be 20% or less"],
    ["current rate text", { currentRate: "abc" }, "currentRate", "Enter your rate"],
    ["empty band rate", band("800+", ""), "bandRates.800+", "Enter the rate for 800+"],
    ["band rate above 20%", band("650-699", 21), "bandRates.650-699", "The rate for 650 to 699 must be 20% or less"],
  ])("flags %s on the right field with a clear message", (_name, patch, field, message) => {
    expect(errorsFor(withField(patch))[field]).toBe(message);
  });

  it("never shows a generic message", () => {
    const errors = errorsFor({ loanAmount: "x", tenureYears: "x", currentRate: "x", repoRate: "x", bandRates: {}, switchRate: "x" });
    for (const m of Object.values(errors)) expect(m).not.toMatch(/^Invalid/);
    expect(Object.keys(errors)).toHaveLength(10);
  });

  it("treats an empty current rate as 'use my band rate'", () => {
    for (const v of ["", "  ", null, undefined]) {
      expect(validateAssumptions(withField({ currentRate: v }))).toMatchObject({ ok: true, value: { currentRate: null } });
    }
  });

  it("accepts edge values: 20% rate, 30 years, 12.5 years, 1 month", () => {
    for (const patch of [{ switchRate: 20 }, { tenureYears: 30 }, { tenureYears: 12.5 }, { tenureYears: 1 / 12 }]) {
      expect(validateAssumptions(withField(patch)).ok).toBe(true);
    }
  });

  it("accepts plain numeric strings from form inputs, trimmed", () => {
    const r = validateAssumptions(withField({ loanAmount: " 4000000 ", currentRate: "8.1" }));
    expect(r).toMatchObject({ ok: true, value: { loanAmount: 40_00_000, currentRate: 8.1 } });
  });

  it("drops unknown keys", () => {
    const r = validateAssumptions(withField({ extra: 1 }));
    expect(r.ok && "extra" in r.value).toBe(false);
  });
});
