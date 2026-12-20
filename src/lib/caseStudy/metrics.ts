import type { Flow } from "@/lib/events/catalog";

// PRD section 3 product metrics, from the same ordered funnel counts as /funnel.
// Names and definitions are shown as written in the PRD (COPY.md C-509).

type StepUsers = { name: string; users: number }[];

const METRICS = [
  { id: "activation", flow: "activation", name: "Activation", definition: "% of visitors who pick a persona and see their rupee number.", from: "landing_viewed", to: "calculator_viewed" },
  { id: "review", flow: "review", name: "Review conversion", definition: "% of users shown the reprice nudge who reach `sure_review_requested`.", from: "reprice_nudge_shown", to: "sure_review_requested" },
  { id: "plan", flow: "plan", name: "Action plan engagement", definition: "% who complete at least 1 action; streak length.", note: "Streak length stays in each browser, so it is not counted here.", from: "plan_viewed", to: "action_completed" },
  { id: "dispute", flow: "dispute", name: "Dispute conversion", definition: "% who start the error check and reach `sure_dispute_help_requested`.", from: "dispute_started", to: "sure_dispute_help_requested" },
] as const satisfies readonly { id: string; flow: Flow; name: string; definition: string; note?: string; from: string; to: string }[];

export const METRIC_FLOWS: Flow[] = METRICS.map((m) => m.flow);

export type MetricRow = { id: string; name: string; definition: string; note: string | null; from: number; to: number; pct: number | null };

export function metricRows(counts: Partial<Record<Flow, StepUsers>>): { key: number; rows: MetricRow[] } {
  const users = (flow: Flow, name: string) => counts[flow]?.find((s) => s.name === name)?.users ?? 0;
  const rows = METRICS.map((m) => {
    const from = users(m.flow, m.from);
    const to = users(m.flow, m.to);
    return { id: m.id, name: m.name, definition: m.definition, note: "note" in m ? m.note : null, from, to, pct: from > 0 ? Math.round((to / from) * 100) : null };
  });
  return { key: users("review", "sure_review_requested"), rows };
}
