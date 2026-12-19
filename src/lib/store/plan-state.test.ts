import { describe, expect, it } from "vitest";
import { freshState, stateForPersona, withActionDone, withCardSpend } from "./state";

const p2 = () => stateForPersona(freshState(), "P2");

describe("withCardSpend", () => {
  it("saves a whole-rupee spend for a card of the current persona", () => {
    expect(withCardSpend(p2(), "p2-c1", 90_000).cardSpends).toEqual({ "p2-c1": 90_000 });
  });
  it("ignores cards of other personas and invalid amounts", () => {
    const s = p2();
    expect(withCardSpend(s, "p1-c1", 5)).toBe(s);
    expect(withCardSpend(s, "p2-c1", -1)).toBe(s);
    expect(withCardSpend(s, "p2-c1", 1.5)).toBe(s);
    expect(withCardSpend(freshState(), "p2-c1", 5).cardSpends).toEqual({});
  });
  it("an edit that changes a spend clears a done pay-down (the amount it meant has changed)", () => {
    const s = withActionDone(p2(), "reduce-utilisation", true);
    expect(withCardSpend(s, "p2-c1", 90_000).actionsDone).toEqual([]);
    const kept = withActionDone(withCardSpend(p2(), "p2-c1", 90_000), "reduce-utilisation", true);
    // Saving the same amount again keeps it.
    expect(withCardSpend(kept, "p2-c1", 90_000).actionsDone).toEqual(["reduce-utilisation"]);
  });
  it("is cleared when another persona is picked", () => {
    const s = withCardSpend(p2(), "p2-c1", 90_000);
    expect(stateForPersona(s, "P1").cardSpends).toEqual({});
  });
});

describe("withActionDone", () => {
  it("paid-on-time: marking raises the streak by one month (PRD F4)", () => {
    const s = withActionDone(p2(), "paid-on-time", true);
    expect(s.streakMonths).toBe(1);
    expect(s.actionsDone).toEqual(["paid-on-time"]);
  });
  it("paid-on-time: mark, undo, mark again ends at exactly +1 month", () => {
    let s = withActionDone(p2(), "paid-on-time", true);
    s = withActionDone(s, "paid-on-time", false);
    expect(s.streakMonths).toBe(0);
    s = withActionDone(s, "paid-on-time", true);
    s = withActionDone(s, "paid-on-time", true);
    expect(s.streakMonths).toBe(1);
  });
  it("paid-on-time: undo without a mark changes nothing", () => {
    const s = p2();
    expect(withActionDone(s, "paid-on-time", false).streakMonths).toBe(0);
  });

  it("adds once and removes on undo", () => {
    const a = withActionDone(p2(), "reduce-utilisation", true);
    expect(withActionDone(a, "reduce-utilisation", true).actionsDone).toEqual(["reduce-utilisation"]);
    expect(withActionDone(a, "reduce-utilisation", false).actionsDone).toEqual([]);
  });
});
