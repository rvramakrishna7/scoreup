import { SIMULATION_POINTS, UTILISATION_TARGET_PCT } from "@/config/assumptions";
import type { ACTION_IDS } from "@/lib/events/catalog";
import { formatRupees } from "@/lib/finance/format";
import type { Persona } from "@/lib/personas/personas";
import { cardMeters } from "./utilisation";

// The plan's actions (PRD F4): at most 3, ranked by the estimated points per update from
// the simulation table (SPEC section 7). Illustrative, labelled as estimates on the page.

export type ActionId = (typeof ACTION_IDS)[number];

export type PlanAction = {
  id: ActionId;
  title: string;
  /** One line: why this helps. */
  reason: string;
  /** Estimated points (SPEC section 7); 0 when it helps only indirectly. Used for ranking. */
  points: number;
  /** How the page states the estimate. */
  impact: string;
  /** False when the action is finished on another page (the report check). */
  markable: boolean;
};

const nextUpdate = (n: number) => `Estimated +${n} points at the next update (simulation)`;

export const MAX_ACTIONS = 3;

export function planActions(persona: Persona, spends: Record<string, number>): PlanAction[] {
  const all: PlanAction[] = [];

  if (persona.reportHasErrors) {
    all.push({
      id: "check-report",
      title: "Check your credit report for errors",
      reason: "A loan that is not yours can hold your score down until the bureau corrects it.",
      points: SIMULATION_POINTS.disputeResolved,
      impact: `Estimated +${SIMULATION_POINTS.disputeResolved} points once the wrong loan is removed (simulation)`,
      markable: false,
    });
  }

  const toPay = cardMeters(persona, spends).reduce((s, c) => s + c.payToTarget, 0);
  if (toPay > 0) {
    all.push({
      id: "reduce-utilisation",
      title: `Pay ${formatRupees(toPay)} towards your cards`,
      reason: `Brings each card to ${UTILISATION_TARGET_PCT}% of its limit or less. High card use is a common reason for a lower score.`,
      points: SIMULATION_POINTS.allCardsAtTarget,
      impact: nextUpdate(SIMULATION_POINTS.allCardsAtTarget),
      markable: true,
    });
  }

  all.push({
    id: "paid-on-time",
    title: "Pay this month's dues on time",
    reason: "Every on-time month adds to your payment history and your streak.",
    points: SIMULATION_POINTS.paidOnTime,
    impact: nextUpdate(SIMULATION_POINTS.paidOnTime),
    markable: true,
  });

  all.push({
    id: "due-date-reminder",
    title: "Set due date reminders",
    reason: "A calendar reminder makes a missed due date less likely.",
    points: 0,
    impact: "Helps you stay on time",
    markable: true,
  });

  // Stable sort: equal points keep the order above.
  return all.sort((a, b) => b.points - a.points).slice(0, MAX_ACTIONS);
}
