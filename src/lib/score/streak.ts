import { STREAK_MILESTONES } from "@/config/assumptions";
import type { PaymentMonth } from "@/lib/personas/personas";

// Monthly on-time streak (PRD F4, SPEC section 7). Months, never days. A late month in the
// history restarts the count (the UI keeps the message neutral). A simulated month that the
// user does not mark as paid keeps the streak where it is: not marking is not a missed
// payment (D-032).
//
// Stored state: `streakMonths` holds only the months marked on time in the app; the shown
// streak is history streak + streakMonths. "Marked this month" is the PAID_ACTION_ID entry
// in `actionsDone`, which advanceCycle clears.

export const PAID_ACTION_ID = "paid-on-time";

/** Consecutive on-time months counted back from the latest month (history is oldest first). */
export function streakFromHistory(history: readonly PaymentMonth[]): number {
  let n = 0;
  for (let i = history.length - 1; i >= 0 && history[i] === "on_time"; i--) n++;
  return n;
}

/** History streak plus months marked on time in the app. */
export function totalStreak(history: readonly PaymentMonth[], appMonths: number): number {
  if (!Number.isInteger(appMonths) || appMonths < 0) throw new RangeError("appMonths must be a whole number >= 0");
  return streakFromHistory(history) + appMonths;
}

type CycleState = { streakMonths: number; actionsDone: string[]; cycle: number };

/** Marks this month paid on time: +1 month, at most once per simulated month. */
export function markPaidOnTime<S extends CycleState>(s: S): S {
  if (s.actionsDone.includes(PAID_ACTION_ID)) return s;
  return { ...s, streakMonths: s.streakMonths + 1, actionsDone: [...s.actionsDone, PAID_ACTION_ID] };
}

/** Undoes this month's mark: -1 month. Only a mark from this month exists (advanceCycle clears it). */
export function unmarkPaidOnTime<S extends CycleState>(s: S): S {
  if (!s.actionsDone.includes(PAID_ACTION_ID)) return s;
  return { ...s, streakMonths: s.streakMonths - 1, actionsDone: s.actionsDone.filter((a) => a !== PAID_ACTION_ID) };
}

/** Moves to the next simulated month: this month's actions are cleared. */
export function advanceCycle<S extends CycleState>(s: S): S {
  return { ...s, cycle: s.cycle + 1, actionsDone: [] };
}

/** The next milestone and progress towards it (0 to 1), or null past the last one. */
export function nextMilestone(streak: number): { target: number; progress: number } | null {
  if (!Number.isInteger(streak) || streak < 0) throw new RangeError("streak must be a whole number >= 0");
  const target = STREAK_MILESTONES.find((m) => m > streak);
  return target === undefined ? null : { target, progress: streak / target };
}
