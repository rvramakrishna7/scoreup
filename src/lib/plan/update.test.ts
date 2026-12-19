import { describe, expect, it } from "vitest";
import { freshState, stateForPersona, withActionDone } from "@/lib/store/state";
import { alertOffer, simulatePlanUpdate, streakSummary } from "./update";

const p = (id: "P1" | "P2" | "P3") => stateForPersona(freshState(), id);

// Points from SPEC section 7: all cards at target +12, card use reduced +5, paid on time +5.
describe("simulatePlanUpdate (T-015, D-044)", () => {
  it("P2 with the pay-down and paid on time: 735 + 12 + 5 = 752, into 750–799 (SPEC golden)", () => {
    let s = withActionDone(p("P2"), "reduce-utilisation", true);
    s = withActionDone(s, "paid-on-time", true);
    const { state, result } = simulatePlanUpdate(s);
    expect([result.before, result.after, result.change]).toEqual([735, 752, 17]);
    expect(result.crossedInto?.label).toBe("750 to 799");
    expect(state.score).toBe(752);
    // D-044: spends drop to the 30% target balance: 3,00,000 → 90,000; 2,00,000 → 60,000.
    expect(state.cardSpends).toEqual({ "p2-c1": 90_000, "p2-c2": 60_000 });
    expect(state.actionsDone).toEqual([]);
    expect(state.cycle).toBe(1);
    expect(state.streakMonths).toBe(1); // counted when marked, not again here
  });

  it("the same pay-down cannot earn twice: the next update with nothing done adds 0", () => {
    let s = withActionDone(p("P2"), "reduce-utilisation", true);
    s = simulatePlanUpdate(s).state;
    const next = simulatePlanUpdate(s);
    expect(next.result.change).toBe(0);
    expect(next.state.score).toBe(747); // 735 + 12
  });

  it("only paid on time: 735 + 5 = 740, no band change", () => {
    const { result } = simulatePlanUpdate(withActionDone(p("P2"), "paid-on-time", true));
    expect([result.after, result.change, result.crossedInto]).toEqual([740, 5, null]);
  });

  it("nothing done: no change (D-032)", () => {
    const { result, state } = simulatePlanUpdate(p("P3"));
    expect(result.change).toBe(0);
    expect(state.score).toBe(728);
  });

  it("P1 pay-down: each card drops to its 30% balance (60,000 and 30,000), +12", () => {
    const { state, result } = simulatePlanUpdate(withActionDone(p("P1"), "reduce-utilisation", true));
    expect(state.cardSpends).toEqual({ "p1-c1": 60_000, "p1-c2": 30_000 });
    expect(result.change).toBe(12); // 680 → 692
  });
});

describe("the Sure alert fires only in an update that crosses a band with the alert on", () => {
  const ready = (alert: boolean) => {
    let s = withActionDone(p("P2"), "reduce-utilisation", true);
    s = withActionDone(s, "paid-on-time", true);
    return { ...s, alertEnabled: alert };
  };
  it("alert on and 735 → 752 crosses 750: fires into 750 to 799, then the alert is off", () => {
    const { state, alertFired } = simulatePlanUpdate(ready(true));
    expect(alertFired?.label).toBe("750 to 799");
    expect(state.alertEnabled).toBe(false);
  });
  it("alert off: crossing does not fire", () => {
    expect(simulatePlanUpdate(ready(false)).alertFired).toBeNull();
  });
  it("alert on, no band cross (735 → 740): nothing fires and the alert stays on", () => {
    const { state, alertFired } = simulatePlanUpdate({ ...withActionDone(p("P2"), "paid-on-time", true), alertEnabled: true });
    expect(alertFired).toBeNull();
    expect(state.alertEnabled).toBe(true);
  });
});

describe("alertOffer (PRD F4: within 30 points of the next band)", () => {
  it("P2 735 is 15 from 750–799; P3 728 is 22 from 750–799; P1 680 is 20 from 700–749", () => {
    expect(alertOffer(735)).toEqual({ points: 15, threshold: 750, band: "750 to 799" });
    expect(alertOffer(728)).toEqual({ points: 22, threshold: 750, band: "750 to 799" });
    expect(alertOffer(680)).toEqual({ points: 20, threshold: 700, band: "700 to 749" });
  });
  it("not shown 31 or more points away, or in the top band", () => {
    expect(alertOffer(719)).toBeNull(); // 750 - 719 = 31
    expect(alertOffer(720)).not.toBeNull(); // 30
    expect(alertOffer(850)).toBeNull();
  });
});

describe("streakSummary", () => {
  it("P2: 6 on-time months in history, next milestone 12", () => {
    expect(streakSummary(p("P2"))).toEqual({ months: 6, milestone: 12, lateMonthsAgo: null, markedThisMonth: false });
  });
  it("P2 marked this month: 6 + 1 = 7 (the mockup's 7 months)", () => {
    expect(streakSummary(withActionDone(p("P2"), "paid-on-time", true))).toMatchObject({ months: 7, markedThisMonth: true });
  });
  it("P1: late 3 months ago (history: on, on, on, late, on, on), streak 2, next milestone 3", () => {
    expect(streakSummary(p("P1"))).toEqual({ months: 2, milestone: 3, lateMonthsAgo: 3, markedThisMonth: false });
  });
  it("P1 after one simulated month: the late payment is 4 months ago", () => {
    expect(streakSummary({ ...p("P1"), cycle: 1 }).lateMonthsAgo).toBe(4);
  });
});
