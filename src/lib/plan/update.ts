import { nextBand, type Band } from "@/lib/score/bands";
import { simulateCycle, type CycleResult } from "@/lib/score/simulate";
import { PAID_ACTION_ID, advanceCycle, nextMilestone, streakFromHistory, totalStreak } from "@/lib/score/streak";
import { getPersona } from "@/lib/personas/personas";
import type { StoredState } from "@/lib/store/state";
import { cardMeters, targetBalance } from "./utilisation";

// "Simulate next update", the Sure alert offer and the streak view (PRD F4, T-015).

const REDUCE = "reduce-utilisation";

/**
 * One simulated reporting cycle (D-044): with the pay-down done, each card goes from its
 * current spend to min(spend, 30% target balance) and the spends are saved, so the same
 * pay-down cannot earn twice. Paid on time counts if marked. Then the next month starts.
 */
export type PlanUpdate = {
  state: StoredState;
  result: CycleResult;
  /** The band the user's Sure alert fired into, or null. A fired alert turns off. */
  alertFired: Band | null;
};

export function simulatePlanUpdate(state: StoredState): PlanUpdate {
  if (!state.personaId) throw new Error("no persona");
  const persona = getPersona(state.personaId);
  const paid = state.actionsDone.includes(REDUCE);
  const cards = cardMeters(persona, state.cardSpends).map((c) => ({
    id: c.id,
    limit: c.limit,
    balanceBefore: c.spend,
    balanceAfter: paid ? Math.min(c.spend, targetBalance(c.limit)) : c.spend,
  }));
  const result = simulateCycle({
    score: state.score,
    cards,
    paidOnTime: state.actionsDone.includes(PAID_ACTION_ID),
    disputeResolved: false,
  });
  const cardSpends = paid
    ? { ...state.cardSpends, ...Object.fromEntries(cards.map((c) => [c.id, c.balanceAfter])) }
    : state.cardSpends;
  const alertFired = state.alertEnabled && result.crossedInto ? result.crossedInto : null;
  const alertEnabled = alertFired ? false : state.alertEnabled;
  return { state: advanceCycle({ ...state, score: result.after, cardSpends, alertEnabled }), result, alertFired };
}

/** PRD F4: the alert card shows when the score is within 30 points below the next band. */
export const ALERT_WITHIN_POINTS = 30;

export function alertOffer(score: number): { points: number; threshold: number; band: string } | null {
  const next = nextBand(score);
  if (!next) return null;
  const points = next.min - score;
  return points <= ALERT_WITHIN_POINTS ? { points, threshold: next.min, band: next.label } : null;
}

export type StreakSummary = { months: number; milestone: number | null; lateMonthsAgo: number | null; markedThisMonth: boolean };

export function streakSummary(state: Pick<StoredState, "personaId" | "streakMonths" | "cycle" | "actionsDone">): StreakSummary {
  if (!state.personaId) throw new Error("no persona");
  const history = getPersona(state.personaId).paymentHistory;
  const months = totalStreak(history, state.streakMonths);
  const historyStreak = streakFromHistory(history);
  return {
    months,
    milestone: nextMilestone(months)?.target ?? null,
    // The late month sits just before the history streak; each simulated month adds one.
    lateMonthsAgo: history.includes("late") ? historyStreak + 1 + state.cycle : null,
    markedThisMonth: state.actionsDone.includes(PAID_ACTION_ID),
  };
}

