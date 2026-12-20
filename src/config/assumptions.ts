import { z } from "zod";

// The only place for numbers that are assumptions (AGENTS.md conventions).
// All are illustrative and editable by the user (PRD F2). Every rate is the RBI repo rate plus
// a spread (PRD F2 v0.8, CR-008): the repo rate is a checked fact (6.00%, RBI MPC, 4 Dec 2026);
// the spreads are assumptions shaped by Sure's blog example, not bank data.

export const BAND_IDS = ["below650", "650-699", "700-749", "750-799", "800+"] as const;
export type BandId = (typeof BAND_IDS)[number];

export type Assumptions = {
  loanAmount: number;
  /** Remaining tenure in years; must be a whole number of months (e.g. 12.5). */
  tenureYears: number;
  /** The borrower's own spread over the repo rate; null (or an empty field) means "use my score band's spread". */
  currentSpread: number | null;
  repoRate: number;
  bandSpreads: Record<BandId, number>;
  /** Assumed spread through a Sure partner lender (a switch), not a quote. */
  switchSpread: number;
};

/** When the default repo rate was set by the RBI MPC (shown next to it in the sheet). */
export const REPO_RATE_SINCE = "4 Dec 2026";

export const defaultAssumptions: Assumptions = {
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
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Rate = repo + spread, rounded to 2 decimals so 6.00 + 2.65 is 8.65, not 8.649999. */
export const rateFrom = (repoRate: number, spread: number) => round2(repoRate + spread);

/** The spread that gives this rate at the current repo rate (e.g. a rate typed on the review step). */
export const spreadFor = (a: Pick<Assumptions, "repoRate">, rate: number) => round2(rate - a.repoRate);

export type Rates = { bandRates: Record<BandId, number>; switchRate: number; currentRate: number | null };

/** Every rate the app shows, from the repo rate and the spreads. Pure. */
export function rates(a: Assumptions): Rates {
  return {
    bandRates: Object.fromEntries(BAND_IDS.map((id) => [id, rateFrom(a.repoRate, a.bandSpreads[id])])) as Record<BandId, number>,
    switchRate: rateFrom(a.repoRate, a.switchSpread),
    currentRate: a.currentSpread === null ? null : rateFrom(a.repoRate, a.currentSpread),
  };
}

// maxRatePct and maxTenureYears come from PRD F2. maxLoanAmount (₹10 crore) is an
// assumption: a sane ceiling for a home loan demo so the UI never shows absurd numbers.
// maxCardSpend: a typo guard for the plan's card spend edit, far above any mock card limit.
// maxSpreadPct (10%): an assumption, far above any real home loan spread; it keeps typos out.
export const LIMITS = { maxRatePct: 20, maxSpreadPct: 10, maxTenureYears: 30, maxLoanAmount: 10_00_00_000, maxCardSpend: 10_00_00_000 } as const;

const BAND_SPREAD_LABELS: Record<BandId, string> = {
  below650: "the spread for below 650",
  "650-699": "the spread for 650 to 699",
  "700-749": "the spread for 700 to 749",
  "750-799": "the spread for 750 to 799",
  "800+": "the spread for 800+",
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

const spread = (label: string) =>
  numberInput(label).pipe(
    z
      .number()
      .min(0, { error: `${capitalise(label)} cannot be negative` })
      .max(LIMITS.maxSpreadPct, { error: `${capitalise(label)} must be ${LIMITS.maxSpreadPct}% or less` }),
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
  currentSpread: z.preprocess(
    (v) => (v === undefined || (typeof v === "string" && v.trim() === "") ? null : v),
    z.union([z.null(), spread("your spread")]),
  ),
  repoRate: rate("the repo rate"),
  bandSpreads: z.object({
    below650: spread(BAND_SPREAD_LABELS.below650),
    "650-699": spread(BAND_SPREAD_LABELS["650-699"]),
    "700-749": spread(BAND_SPREAD_LABELS["700-749"]),
    "750-799": spread(BAND_SPREAD_LABELS["750-799"]),
    "800+": spread(BAND_SPREAD_LABELS["800+"]),
  }),
  switchSpread: spread("the partner lender spread"),
});

/**
 * A rate typed on the review step ("Current rate") becomes the borrower's spread over the repo
 * rate, so it keeps moving with the repo rate. Errors use the screen's own words.
 */
export function ownRateToSpread(
  a: Pick<Assumptions, "repoRate">,
  input: unknown,
): { ok: true; spread: number } | { ok: false; error: string } {
  const r = numberInput("the current rate").safeParse(input);
  if (!r.success) return { ok: false, error: r.error.issues[0].message };
  // Stored as a 2-decimal spread, so more decimals would be changed without telling the user.
  if (Math.abs(r.data * 100 - Math.round(r.data * 100)) > 1e-9) return { ok: false, error: "Enter the current rate with up to 2 decimals" };
  const s = spreadFor(a, r.data);
  if (s < 0) return { ok: false, error: `Current rate cannot be below the repo rate (${a.repoRate.toFixed(2)}%)` };
  if (s > LIMITS.maxSpreadPct) return { ok: false, error: `Current rate must be ${rateFrom(a.repoRate, LIMITS.maxSpreadPct).toFixed(2)}% or less` };
  return { ok: true, spread: s };
}

export type ValidationResult =
  | { ok: true; value: Assumptions }
  | { ok: false; errors: Record<string, string> };

/** Validates edited assumptions. Errors are keyed by field path, e.g. "bandSpreads.800+". */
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
      errors[key] ??= inner?.message ?? "Enter your spread";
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
