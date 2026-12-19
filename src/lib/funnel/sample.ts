import type { Flow } from "@/lib/events/catalog";

// Fixed sample counts for the "Sample data" toggle (F7). Never written to the database and
// never mixed with real counts. Proposed in T-010: pending owner review (D-041).
// Each list has one number per step of the flow, in step order, and never goes up.
export const SAMPLE_FUNNELS: Record<Flow, number[]> = {
  review: [1200, 540, 430, 310],
  activation: [3000, 1800, 1650],
  switch: [310, 95],
  plan: [1400, 820, 610],
  alert: [600, 260],
  dispute: [450, 210, 160, 120],
};
