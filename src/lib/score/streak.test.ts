import { describe, expect, it } from "vitest";
import { getPersona } from "@/lib/personas/personas";
import { STREAK_MILESTONES, markPaidOnTime, nextMilestone, streakFromHistory, totalStreak } from "./streak";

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

  it("adds months marked on time in the app", () => {
    expect(totalStreak(["late", "on_time"], 2)).toBe(3);
  });

  it("goes up at most once per simulated month", () => {
    expect(markPaidOnTime({ appMonths: 0, markedThisCycle: false })).toEqual({ appMonths: 1, markedThisCycle: true });
    expect(markPaidOnTime({ appMonths: 1, markedThisCycle: true })).toEqual({ appMonths: 1, markedThisCycle: true });
  });

  it("shows progress to the next milestone", () => {
    expect(STREAK_MILESTONES).toEqual([3, 6, 12, 24]);
    expect(nextMilestone(2)).toEqual({ target: 3, progress: 2 / 3 });
    expect(nextMilestone(6)).toEqual({ target: 12, progress: 0.5 });
    expect(nextMilestone(30)).toBeNull();
  });
});
