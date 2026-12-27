import { describe, expect, it } from "vitest";
import { defaultAssumptions, ownRateToSpread, rates, spreadFor, validateAssumptions } from "./assumptions";

describe("default assumptions (PRD F2 table, v0.8: repo + spread)", () => {
  it("match the PRD: repo 6.00% (RBI, 4 Dec 2026) and the owner's spreads", () => {
    expect(defaultAssumptions).toEqual({
      loanAmount: 50_00_000,
      tenureYears: 20,
      currentSpread: null,
      repoRate: 6,
      bandSpreads: {
        "800+": 1.9,
        "750-799": 2.15,
        "700-749": 2.65,
        "650-699": 3.35,
        below650: 4.25,
      },
      switchSpread: 2,
    });
  });

  it("give the PRD rates: repo 6.00 + spread = 7.90, 8.15, 8.65, 9.35, 10.25 and switch 8.00", () => {
    expect(rates(defaultAssumptions)).toEqual({
      bandRates: { "800+": 7.9, "750-799": 8.15, "700-749": 8.65, "650-699": 9.35, below650: 10.25 },
      switchRate: 8,
      currentRate: null,
    });
  });

  it("editing the repo rate moves every rate, the borrower's own rate included", () => {
    // 6.50 + 2.65 = 9.15; 6.50 + 2.15 = 8.65; 6.50 + 2.00 = 8.50; own spread 3.35: 6.50 + 3.35 = 9.85
    const r = rates({ ...defaultAssumptions, repoRate: 6.5, currentSpread: 3.35 });
    expect(r.bandRates["700-749"]).toBe(9.15);
    expect(r.bandRates["750-799"]).toBe(8.65);
    expect(r.switchRate).toBe(8.5);
    expect(r.currentRate).toBe(9.85);
  });

  it("rounds rates and spreads to 2 decimals (no 8.649999)", () => {
    expect(rates({ ...defaultAssumptions, repoRate: 6.1, currentSpread: 2.2 }).currentRate).toBe(8.3);
    // 8.65 − 6.00 = 2.65
    expect(spreadFor(defaultAssumptions, 8.65)).toBe(2.65);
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
  const band = (id: string, v: unknown) => ({ bandSpreads: { ...defaultAssumptions.bandSpreads, [id]: v } });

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
    ["partner spread above 10%", { switchSpread: 10.01 }, "switchSpread", "The partner lender spread must be 10% or less"],
    ["negative partner spread", { switchSpread: "-1" }, "switchSpread", "The partner lender spread cannot be negative"],
    ["repo rate above 20%", { repoRate: 21 }, "repoRate", "The repo rate must be 20% or less"],
    ["negative repo rate", { repoRate: "-0.5" }, "repoRate", "The repo rate cannot be negative"],
    ["own spread above 10%", { currentSpread: 25 }, "currentSpread", "Your spread must be 10% or less"],
    ["own spread text", { currentSpread: "abc" }, "currentSpread", "Enter your spread"],
    ["empty band spread", band("800+", ""), "bandSpreads.800+", "Enter the spread for 800+"],
    ["band spread above 10%", band("650-699", 11), "bandSpreads.650-699", "The spread for 650 to 699 must be 10% or less"],
  ])("flags %s on the right field with a clear message", (_name, patch, field, message) => {
    expect(errorsFor(withField(patch))[field]).toBe(message);
  });

  it("never shows a generic message", () => {
    const errors = errorsFor({ loanAmount: "x", tenureYears: "x", currentSpread: "x", repoRate: "x", bandSpreads: {}, switchSpread: "x" });
    for (const m of Object.values(errors)) expect(m).not.toMatch(/^Invalid/);
    expect(Object.keys(errors)).toHaveLength(10);
  });

  it("treats an empty own spread as 'use my band's spread'", () => {
    for (const v of ["", "  ", null, undefined]) {
      expect(validateAssumptions(withField({ currentSpread: v }))).toMatchObject({ ok: true, value: { currentSpread: null } });
    }
  });

  it("accepts edge values: 20% repo, 10% spread, 0% spread, 30 years, 12.5 years, 1 month", () => {
    for (const patch of [{ repoRate: 20 }, { switchSpread: 10 }, { switchSpread: 0 }, { tenureYears: 30 }, { tenureYears: 12.5 }, { tenureYears: 1 / 12 }]) {
      expect(validateAssumptions(withField(patch)).ok).toBe(true);
    }
  });

  it("accepts plain numeric strings from form inputs, trimmed", () => {
    const r = validateAssumptions(withField({ loanAmount: " 4000000 ", currentSpread: "2.1" }));
    expect(r).toMatchObject({ ok: true, value: { loanAmount: 40_00_000, currentSpread: 2.1 } });
  });

  it("drops unknown keys", () => {
    const r = validateAssumptions(withField({ extra: 1 }));
    expect(r.ok && "extra" in r.value).toBe(false);
  });
});

describe("ownRateToSpread (a rate typed on the review step)", () => {
  it("stores 9.00% as a 3.00 spread over the 6.00% repo rate", () => {
    expect(ownRateToSpread(defaultAssumptions, "9")).toEqual({ ok: true, spread: 3 });
  });

  it("explains rates it cannot store", () => {
    // The limit is repo + the 10% spread limit: 6.00 + 10.00 = 16.00
    expect(ownRateToSpread(defaultAssumptions, "25")).toEqual({ ok: false, error: "Current rate must be 16.00% or less" });
    expect(ownRateToSpread(defaultAssumptions, "8.125")).toEqual({ ok: false, error: "Enter the current rate with up to 2 decimals" });
    expect(ownRateToSpread(defaultAssumptions, "5.996")).toEqual({ ok: false, error: "Enter the current rate with up to 2 decimals" });
    expect(ownRateToSpread(defaultAssumptions, "")).toEqual({ ok: false, error: "Enter the current rate" });
    expect(ownRateToSpread(defaultAssumptions, "5.5")).toEqual({ ok: false, error: "Current rate cannot be below the repo rate (6.00%)" });
    // 6.00 + 10.00 (the spread limit) = 16.00
    expect(ownRateToSpread(defaultAssumptions, "17")).toEqual({ ok: false, error: "Current rate must be 16.00% or less" });
  });
});

describe("persona loan rates (PRD section 4, v0.8)", () => {
  it("are the default repo rate plus their band's spread: Rohit 6.00 + 3.35, Ananya and Farhan 6.00 + 2.65", async () => {
    const { getPersona } = await import("@/lib/personas/personas");
    expect(spreadFor(defaultAssumptions, getPersona("P1").loan.rate)).toBe(defaultAssumptions.bandSpreads["650-699"]);
    expect(spreadFor(defaultAssumptions, getPersona("P2").loan.rate)).toBe(defaultAssumptions.bandSpreads["700-749"]);
    expect(spreadFor(defaultAssumptions, getPersona("P3").loan.rate)).toBe(defaultAssumptions.bandSpreads["700-749"]);
  });
});
