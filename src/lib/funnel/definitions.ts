import { EVENT_CATALOG, type EventName, type Flow } from "@/lib/events/catalog";

// Funnels come from the event catalog: each flow's events in step order (SPEC section 5).
// The review flow comes first: it ends in the key conversion, sure_review_requested (F7).

/** Step labels shown on /funnel. Approved by the owner on 2026-12-19 (D-041). */
export const STEP_LABELS: Partial<Record<EventName, string>> = {
  landing_viewed: "Opened ScoreUp",
  persona_selected: "Picked a profile",
  calculator_viewed: "Saw the rupee gap",
  reprice_nudge_shown: "Saw the review nudge",
  sure_review_started: "Started a Sure review",
  loan_details_confirmed: "Confirmed loan details",
  sure_review_requested: "Requested a Sure review",
  switch_offer_shown: "Saw the switch offer",
  sure_switch_requested: "Asked Sure about a switch",
  plan_viewed: "Opened the action plan",
  action_completed: "Marked an action done",
  score_update_simulated: "Simulated a score update",
  sure_alert_offered: "Saw the band alert offer",
  sure_alert_enabled: "Turned on the Sure alert",
  dispute_started: "Opened the report check",
  dispute_item_flagged: "Flagged a report item",
  dispute_issue_confirmed: "Confirmed the issue",
  sure_dispute_help_requested: "Asked Sure for dispute help",
};

export const FLOW_ORDER: Flow[] = ["review", "activation", "switch", "plan", "alert", "dispute"];

export type FunnelStep = { name: EventName; label: string };
export type FunnelDef = { flow: Flow; steps: FunnelStep[] };

export const FUNNELS: FunnelDef[] = FLOW_ORDER.map((flow) => ({
  flow,
  steps: (Object.entries(EVENT_CATALOG) as [EventName, (typeof EVENT_CATALOG)[EventName]][])
    .filter(([, d]) => d.flow === flow)
    .sort(([, a], [, b]) => (a.step ?? 0) - (b.step ?? 0))
    .map(([name]) => ({ name, label: STEP_LABELS[name] ?? name })),
}));

export function funnelFor(flow: Flow): FunnelDef {
  return FUNNELS.find((f) => f.flow === flow)!;
}

/** Flow names in the /funnel picker. Proposed in T-011: pending owner review (D-042). */
export const FLOW_NAMES: Record<Flow, string> = {
  review: "Sure review (key conversion)",
  activation: "First visit",
  switch: "Switch offer",
  plan: "Action plan",
  alert: "Band alert",
  dispute: "Report check and dispute help",
};
