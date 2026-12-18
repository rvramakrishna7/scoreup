import type { PaymentMonth } from "@/lib/personas/personas";

// Monthly on-time streak (PRD F4, SPEC section 7). Months, never days; a late month simply
// restarts the count (the UI keeps the message neutral).

export const STREAK_MILESTONES = [3, 6, 12, 24] as const;

/** Consecutive on-time months counted back from the latest month in the history. */
export function streakFromHistory(history: readonly PaymentMonth[]): number {
  let n = 0;
  for (let i = history.length - 1; i >= 0 && history[i] === "on_time"; i--) n++;
  return n;
}

/** History streak plus months marked on time in the app. */
export function totalStreak(history: readonly PaymentMonth[], appMonths: number): number {
  return streakFromHistory(history) + appMonths;
}

export type MarkState = { appMonths: number; markedThisCycle: boolean };

/** Marks this month paid on time. At most once per simulated month. */
export function markPaidOnTime(s: MarkState): MarkState {
  return s.markedThisCycle ? s : { appMonths: s.appMonths + 1, markedThisCycle: true };
}

/** The next milestone and progress towards it (0 to 1), or null past the last one. */
export function nextMilestone(streak: number): { target: number; progress: number } | null {
  const target = STREAK_MILESTONES.find((m) => m > streak);
  return target === undefined ? null : { target, progress: streak / target };
}
