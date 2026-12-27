import { describe, expect, it } from "vitest";
import { STREAK_MILESTONES } from "@/config/assumptions";
import { getPersona } from "@/lib/personas/personas";
import { freshState } from "@/lib/store/state";
import { PAID_ACTION_ID, advanceCycle, markPaidOnTime, nextMilestone, streakFromHistory, totalStreak } from "./streak";

describe("streak (monthly, PRD F4)", () => {
  it("counts consecutive on-time months back from the latest", () => {
    expect(streakFromHistory(["on_time", "on_time", "on_time"])).toBe(3);
    expect(streakFromHistory([])).toBe(0);
  });

  it("restarts after a late month", () => {
    expect(streakFromHistory(["on_time", "late", "on_time", "on_time"])).toBe(2);
    expect(streakFromHistory(["on_time", "on_time", "late"])).toBe(0);
  });

  it("matches the personas: Rohit 2 (late payment), Ananya 6", () => {
    expect(streakFromHistory(getPersona("P1").paymentHistory)).toBe(2);
    expect(streakFromHistory(getPersona("P2").paymentHistory)).toBe(6);
  });

  it("adds months marked on time in the app, also after a late month", () => {
    expect(totalStreak(["late", "on_time"], 2)).toBe(3);
    expect(totalStreak(["on_time", "late"], 1)).toBe(1);
    expect(() => totalStreak([], -1)).toThrow();
    expect(() => totalStreak([], 1.5)).toThrow();
  });
});

describe("marking months on the stored state", () => {
  it("mark, mark again (no change), next month, mark (+1)", () => {
    const s0 = freshState();
    const s1 = markPaidOnTime(s0);
    expect(s1).toMatchObject({ streakMonths: 1, actionsDone: [PAID_ACTION_ID] });
    expect(markPaidOnTime(s1)).toBe(s1);
    const s2 = advanceCycle(s1);
    expect(s2).toMatchObject({ cycle: 1, actionsDone: [], streakMonths: 1 });
    expect(markPaidOnTime(s2)).toMatchObject({ streakMonths: 2, cycle: 1 });
  });

  it("a month not marked keeps the streak where it is (D-032)", () => {
    const s = advanceCycle(markPaidOnTime(freshState()));
    expect(advanceCycle(s).streakMonths).toBe(1);
  });

  it("keeps other actions until the month ends", () => {
    const s = markPaidOnTime({ ...freshState(), actionsDone: ["pay-card-a"] });
    expect(s.actionsDone).toEqual(["pay-card-a", PAID_ACTION_ID]);
    expect(advanceCycle(s).actionsDone).toEqual([]);
  });
});

describe("milestones", () => {
  it("shows progress to the next milestone", () => {
    expect(STREAK_MILESTONES).toEqual([3, 6, 12, 24]);
    expect(nextMilestone(0)).toEqual({ target: 3, progress: 0 });
    expect(nextMilestone(2)).toEqual({ target: 3, progress: 2 / 3 });
    expect(nextMilestone(6)).toEqual({ target: 12, progress: 0.5 });
    expect(nextMilestone(24)).toBeNull();
  });

  it("rejects negative or fractional streaks", () => {
    expect(() => nextMilestone(-1)).toThrow();
    expect(() => nextMilestone(1.5)).toThrow();
  });
});
