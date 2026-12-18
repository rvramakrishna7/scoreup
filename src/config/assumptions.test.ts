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

  it.each([
    ["empty loan", { loanAmount: "" }, "loanAmount"],
    ["negative loan", { loanAmount: -1 }, "loanAmount"],
    ["zero loan", { loanAmount: 0 }, "loanAmount"],
    ["tenure above 30 years", { tenureYears: 31 }, "tenureYears"],
    ["zero tenure", { tenureYears: 0 }, "tenureYears"],
    ["switch rate above 20%", { switchRate: 20.01 }, "switchRate"],
    ["negative repo rate", { repoRate: -0.5 }, "repoRate"],
    ["current rate above 20%", { currentRate: 25 }, "currentRate"],
    ["empty band rate", { bandRates: { ...defaultAssumptions.bandRates, "800+": "" } }, "bandRates.800+"],
    ["not a number", { loanAmount: "abc" }, "loanAmount"],
  ])("flags %s on the right field", (_name, patch, field) => {
    const errors = errorsFor(withField(patch));
    expect(Object.keys(errors)).toContain(field);
    expect(errors[field]).toMatch(/\S/);
  });

  it("accepts edge values: 20% rate and 30 years", () => {
    const r = validateAssumptions(withField({ switchRate: 20, tenureYears: 30 }));
    expect(r.ok).toBe(true);
  });

  it("accepts numeric strings from form inputs", () => {
    const r = validateAssumptions(withField({ loanAmount: "4000000", currentRate: "8.1" }));
    expect(r).toMatchObject({ ok: true, value: { loanAmount: 40_00_000, currentRate: 8.1 } });
  });
});
