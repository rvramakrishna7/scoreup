import { z } from "zod";

// The only place for numbers that are assumptions (AGENTS.md conventions).
// All are illustrative and editable by the user (PRD F2). [VERIFY] before G3 (T-021):
// repo rate, every band rate and the switch rate.

export const BAND_IDS = ["below650", "650-699", "700-749", "750-799", "800+"] as const;
export type BandId = (typeof BAND_IDS)[number];

export type Assumptions = {
  loanAmount: number;
  tenureYears: number;
  /** The borrower's own rate; null means "use the rate of their score band". */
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

export const LIMITS = { maxRatePct: 20, maxTenureYears: 30 } as const;

// Form inputs arrive as strings; empty or non-numeric text is an error, not 0.
const numberInput = (label: string) =>
  z.preprocess(
    (v) => (typeof v === "string" ? (v.trim() === "" ? undefined : Number(v)) : v),
    z.number({ error: `Enter ${label}` }).refine(Number.isFinite, { error: `Enter ${label}` }),
  );

const rate = (label: string) =>
  numberInput(label).pipe(
    z
      .number()
      .min(0, { error: `${label} cannot be negative` })
      .max(LIMITS.maxRatePct, { error: `${label} must be ${LIMITS.maxRatePct}% or less` }),
  );

const schema = z.object({
  loanAmount: numberInput("the loan amount").pipe(z.number().positive({ error: "Loan amount must be more than 0" })),
  tenureYears: numberInput("the tenure").pipe(
    z
      .number()
      .positive({ error: "Tenure must be more than 0" })
      .max(LIMITS.maxTenureYears, { error: `Tenure must be ${LIMITS.maxTenureYears} years or less` }),
  ),
  currentRate: z.union([z.null(), rate("Your rate")]),
  repoRate: rate("Repo rate"),
  bandRates: z.object(
    Object.fromEntries(BAND_IDS.map((id) => [id, rate("Band rate")])) as Record<BandId, ReturnType<typeof rate>>,
  ),
  switchRate: rate("Switch rate"),
});

export type ValidationResult =
  | { ok: true; value: Assumptions }
  | { ok: false; errors: Record<string, string> };

/** Validates edited assumptions. Errors are keyed by field path, e.g. "bandRates.800+". */
export function validateAssumptions(input: unknown): ValidationResult {
  const r = schema.safeParse(input);
  if (r.success) return { ok: true, value: r.data as Assumptions };
  const errors: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const key = issue.path.join(".");
    errors[key] ??= issue.message;
  }
  return { ok: false, errors };
}
