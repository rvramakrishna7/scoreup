import { z } from "zod";

// The only place for numbers that are assumptions (AGENTS.md conventions).
// All are illustrative and editable by the user (PRD F2). [VERIFY] before G3 (T-021):
// repo rate, every band rate and the switch rate.

export const BAND_IDS = ["below650", "650-699", "700-749", "750-799", "800+"] as const;
export type BandId = (typeof BAND_IDS)[number];

export type Assumptions = {
  loanAmount: number;
  /** Remaining tenure in years; must be a whole number of months (e.g. 12.5). */
  tenureYears: number;
  /** The borrower's own rate; null (or an empty field) means "use my score band's rate". */
  currentRate: number | null;
  repoRate: number;
  bandRates: Record<BandId, number>;
  switchRate: number;
};

export const defaultAssumptions: Assumptions = {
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
};

// maxRatePct and maxTenureYears come from PRD F2. maxLoanAmount (₹10 crore) is an
// assumption: a sane ceiling for a home loan demo so the UI never shows absurd numbers.
// maxCardSpend: a typo guard for the plan's card spend edit, far above any mock card limit.
export const LIMITS = { maxRatePct: 20, maxTenureYears: 30, maxLoanAmount: 10_00_00_000, maxCardSpend: 10_00_00_000 } as const;

const BAND_RATE_LABELS: Record<BandId, string> = {
  below650: "the rate for below 650",
  "650-699": "the rate for 650 to 699",
  "700-749": "the rate for 700 to 749",
  "750-799": "the rate for 750 to 799",
  "800+": "the rate for 800+",
};

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Form inputs arrive as strings. Only plain decimals count ("8.1", "-2", " 40 ");
// empty, hex ("0x10"), exponent ("1e3") or other text is "Enter <label>", not a number.
const PLAIN_DECIMAL = /^-?\d+(\.\d+)?$/;
const numberInput = (label: string) =>
  z.preprocess(
    (v) => {
      if (typeof v !== "string") return v;
      const t = v.trim();
      return PLAIN_DECIMAL.test(t) ? Number(t) : undefined;
    },
    z.number({ error: `Enter ${label}` }),
  );

const rate = (label: string) =>
  numberInput(label).pipe(
    z
      .number()
      .min(0, { error: `${capitalise(label)} cannot be negative` })
      .max(LIMITS.maxRatePct, { error: `${capitalise(label)} must be ${LIMITS.maxRatePct}% or less` }),
  );

const isWholeMonths = (years: number) => Math.abs(years * 12 - Math.round(years * 12)) < 1e-9;

const schema = z.object({
  loanAmount: numberInput("the loan amount").pipe(
    z
      .number()
      .positive({ error: "Loan amount must be more than 0" })
      .max(LIMITS.maxLoanAmount, { error: "Loan amount must be ₹10 crore or less" })
      // after max: zod's int() also rejects numbers above 2^53 with its own message
      .refine(Number.isInteger, { error: "Enter the loan amount in whole rupees" }),
  ),
  tenureYears: numberInput("the tenure").pipe(
    z
      .number()
      .min(1 / 12, { error: "Tenure must be at least 1 month" })
      .max(LIMITS.maxTenureYears, { error: `Tenure must be ${LIMITS.maxTenureYears} years or less` })
      .refine(isWholeMonths, { error: "Tenure must be a whole number of months (e.g. 12.5 years)" }),
  ),
  currentRate: z.preprocess(
    (v) => (v === undefined || (typeof v === "string" && v.trim() === "") ? null : v),
    z.union([z.null(), rate("your rate")]),
  ),
  repoRate: rate("the repo rate"),
  bandRates: z.object({
    below650: rate(BAND_RATE_LABELS.below650),
    "650-699": rate(BAND_RATE_LABELS["650-699"]),
    "700-749": rate(BAND_RATE_LABELS["700-749"]),
    "750-799": rate(BAND_RATE_LABELS["750-799"]),
    "800+": rate(BAND_RATE_LABELS["800+"]),
  }),
  switchRate: rate("the switch rate"),
});

export type ValidationResult =
  | { ok: true; value: Assumptions }
  | { ok: false; errors: Record<string, string> };

/** Validates edited assumptions. Errors are keyed by field path, e.g. "bandRates.800+". */
export function validateAssumptions(input: unknown): ValidationResult {
  const r = schema.safeParse(input);
  if (r.success) {
    const value: Assumptions = r.data; // compile-time check that the schema matches the type
    return { ok: true, value };
  }
  const errors: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const key = issue.path.join(".");
    // A union of null | rate reports one issue per branch; keep the rate branch's message.
    if (issue.code === "invalid_union") {
      const inner = issue.errors.flat().find((i) => i.code !== "invalid_type" || i.expected !== "null");
      errors[key] ??= inner?.message ?? "Enter your rate";
      continue;
    }
    errors[key] ??= issue.message;
  }
  return { ok: false, errors };
}

// Score simulation (SPEC section 7). Illustrative points per reporting cycle, shown to the
// user as "simulation"; not a bureau model.
export const SIMULATION_POINTS = {
  allCardsAtTarget: 12,
  utilisationReduced: 5,
  paidOnTime: 5,
  disputeResolved: 25,
} as const;

// Card utilisation target in whole percent: "common guidance", not a rule (PRD F4).
// Compared in integer rupees (balance × 100 <= limit × pct) to avoid float edge cases.
export const UTILISATION_TARGET_PCT = 30;

// Streak milestones in months (PRD F4 says "for example 6 or 12"; D-032).
export const STREAK_MILESTONES = [3, 6, 12, 24] as const;

// Lenders report every fortnight (RBI/2024-25/60); the next update date is an estimate.
export const REPORTING_INTERVAL_DAYS = 14;
