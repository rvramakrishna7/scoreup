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
  it("is cleared when another persona is picked", () => {
    const s = withCardSpend(p2(), "p2-c1", 90_000);
    expect(stateForPersona(s, "P1").cardSpends).toEqual({});
  });
});

describe("withActionDone", () => {
  it("adds once and removes on undo", () => {
    const a = withActionDone(p2(), "reduce-utilisation", true);
    expect(withActionDone(a, "reduce-utilisation", true).actionsDone).toEqual(["reduce-utilisation"]);
    expect(withActionDone(a, "reduce-utilisation", false).actionsDone).toEqual([]);
  });
});
