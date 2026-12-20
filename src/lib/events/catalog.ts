import { z } from "zod";
import { BAND_IDS } from "@/config/assumptions";
import { PAID_ACTION_ID } from "@/lib/score/streak";

// The only place event names live (AGENTS.md). SPEC section 5, event catalog.
// Props hold numbers, booleans and enums only: never free text or personal data.

/** Rupee amounts in events are rounded to the nearest ₹1,000 (SPEC section 5). */
export function roundRupees(n: number): number {
  return Math.round(n / 1000) * 1000;
}

const rupees = z
  .number()
  .int()
  .min(0)
  .max(1_000_000_000)
  .refine((n) => n % 1000 === 0, "Rupee props are rounded to the nearest ₹1,000");
const band = z.enum(BAND_IDS);
const none = z.strictObject({});

// Enum values not fixed by the SPEC: D-036 (agent, pending owner review).
export const ASSUMPTION_FIELDS = ["loanAmount", "tenureYears", "currentRate", "repoRate", "bandRates", "switchRate"] as const;
export const ACTION_IDS = ["reduce-utilisation", PAID_ACTION_ID, "due-date-reminder", "check-report"] as const;
export const DISPUTE_ISSUES = ["not-mine", "wrong-status", "wrong-amount", "duplicate"] as const;

export const FLOWS = ["activation", "review", "switch", "plan", "alert", "dispute"] as const;
export type Flow = (typeof FLOWS)[number];

function def<P extends z.ZodType>(flow: Flow | null, step: number | null, props: P) {
  return { flow, step, props };
}

export const EVENT_CATALOG = {
  landing_viewed: def("activation", 1, none),
  persona_selected: def("activation", 2, none),
  calculator_viewed: def("activation", 3, z.strictObject({ gapRupees: rupees })),
  assumption_changed: def(null, null, z.strictObject({ field: z.enum(ASSUMPTION_FIELDS) })),
  reprice_nudge_shown: def("review", 1, z.strictObject({ fromBand: band, toBand: band, savingRupees: rupees })),
  sure_review_started: def("review", 2, none),
  loan_details_confirmed: def("review", 3, z.strictObject({ edited: z.boolean() })),
  sure_review_requested: def("review", 4, z.strictObject({ savingRupees: rupees })),
  switch_offer_shown: def("switch", 1, z.strictObject({ savingRupees: rupees })),
  sure_switch_requested: def("switch", 2, none),
  plan_viewed: def("plan", 1, none),
  action_completed: def("plan", 2, z.strictObject({ actionId: z.enum(ACTION_IDS) })),
  score_update_simulated: def("plan", 3, z.strictObject({ delta: z.number().int().min(-600).max(600), bandCrossed: z.boolean() })),
  sure_alert_offered: def("alert", 1, none),
  sure_alert_enabled: def("alert", 2, none),
  dispute_started: def("dispute", 1, none),
  dispute_item_flagged: def("dispute", 2, z.strictObject({ issue: z.enum(DISPUTE_ISSUES) })),
  dispute_issue_confirmed: def("dispute", 3, none),
  sure_dispute_help_requested: def("dispute", 4, z.strictObject({ scoreGain: z.number().int().min(0).max(600) })),
  funnel_viewed: def(null, null, z.strictObject({ mine: z.boolean(), sample: z.boolean() })),
  case_study_viewed: def(null, null, none),
} as const;

export type EventName = keyof typeof EVENT_CATALOG;
export type EventProps<N extends EventName> = z.infer<(typeof EVENT_CATALOG)[N]["props"]>;
export const EVENT_NAMES = Object.keys(EVENT_CATALOG) as EventName[];
