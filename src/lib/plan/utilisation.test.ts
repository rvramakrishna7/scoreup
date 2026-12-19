import { describe, expect, it } from "vitest";
import { LIMITS, UTILISATION_TARGET_PCT } from "@/config/assumptions";
import { getPersona } from "@/lib/personas/personas";
import { atTarget } from "@/lib/score/simulate";
import { cardMeters, parseSpend, payToTarget, targetBalance, utilisationPct } from "./utilisation";

// Numbers below come from the mock personas (src/lib/personas/personas.ts) and the
// 30% target (src/config/assumptions.ts). Each expected value has its calculation.

describe("utilisation maths", () => {
  it("uses the 30% common-guidance target", () => {
    expect(UTILISATION_TARGET_PCT).toBe(30);
  });

  it("P2 Ananya, Card A: 1,20,000 of 3,00,000", () => {
    expect(utilisationPct(1_20_000, 3_00_000)).toBe(40); // 120000 / 300000 = 40%
    expect(targetBalance(3_00_000)).toBe(90_000); // 30% of 300000
    expect(payToTarget(1_20_000, 3_00_000)).toBe(30_000); // 120000 - 90000
  });

  it("P2 Ananya, Card B: 80,000 of 2,00,000", () => {
    expect(utilisationPct(80_000, 2_00_000)).toBe(40); // 80000 / 200000
    expect(payToTarget(80_000, 2_00_000)).toBe(20_000); // 80000 - 60000
  });

  it("P1 Rohit: 1,50,000 of 2,00,000 and 60,000 of 1,00,000", () => {
    expect(utilisationPct(1_50_000, 2_00_000)).toBe(75);
    expect(payToTarget(1_50_000, 2_00_000)).toBe(90_000); // 150000 - 60000
    expect(utilisationPct(60_000, 1_00_000)).toBe(60);
    expect(payToTarget(60_000, 1_00_000)).toBe(30_000); // 60000 - 30000
  });

  it("pays nothing at or under the target", () => {
    expect(payToTarget(90_000, 3_00_000)).toBe(0);
    expect(payToTarget(0, 3_00_000)).toBe(0);
  });

  it("rounds the target down to whole rupees and agrees with the simulation's atTarget", () => {
    // 30% of 1,55,555 = 46,666.5, so the most you can owe at target is 46,666.
    expect(targetBalance(1_55_555)).toBe(46_666);
    expect(payToTarget(46_667, 1_55_555)).toBe(1);
    expect(atTarget(46_666, 1_55_555)).toBe(true);
    expect(atTarget(46_667, 1_55_555)).toBe(false);
  });

  it("rounds the percent to a whole number and shows over-limit use above 100%", () => {
    expect(utilisationPct(1, 3)).toBe(33); // 33.3%
    expect(utilisationPct(2, 3)).toBe(67); // 66.7%
    expect(utilisationPct(2_50_000, 2_00_000)).toBe(125);
  });
});

describe("cardMeters", () => {
  it("uses the persona balance until the user edits a spend", () => {
    const m = cardMeters(getPersona("P2"), {});
    expect(m.map((c) => [c.id, c.spend, c.pct, c.payToTarget])).toEqual([
      ["p2-c1", 1_20_000, 40, 30_000],
      ["p2-c2", 80_000, 40, 20_000],
    ]);
  });

  it("never shows a percent at or under the target when there is something to pay", () => {
    // 30,400 / 1,00,000 = 30.4%; target balance 30,000, so ₹400 to pay. Rounding would say 30%.
    const p = { ...getPersona("P2"), cards: [{ id: "x", name: "Card X", limit: 1_00_000, balance: 30_400, dueDay: 1 }] };
    const [m] = cardMeters(p, {});
    expect(m.payToTarget).toBe(400);
    expect(m.pct).toBe(31); // rounded up when over the target
    // 29,600 / 1,00,000 = 29.6%: at target, normal rounding gives 30.
    expect(cardMeters(p, { x: 29_600 })[0].pct).toBe(30);
  });

  it("uses an edited spend and ignores spends for cards the persona does not have", () => {
    const m = cardMeters(getPersona("P2"), { "p2-c1": 90_000, "p1-c1": 5 });
    expect(m.map((c) => [c.id, c.spend, c.pct, c.payToTarget, c.edited])).toEqual([
      ["p2-c1", 90_000, 30, 0, true],
      ["p2-c2", 80_000, 40, 20_000, false],
    ]);
  });
});

describe("parseSpend", () => {
  it("accepts whole rupees, with or without Indian commas", () => {
    expect(parseSpend("90000")).toBe(90_000);
    expect(parseSpend(" 1,20,000 ")).toBe(1_20_000);
    expect(parseSpend("0")).toBe(0);
  });

  it("refuses empty, negative, decimal, non-numeric and too large values", () => {
    for (const bad of ["", "-5", "1.5", "abc", "1e5", "1,2,3", "12,00"]) expect(parseSpend(bad), bad).toEqual({ error: "format" });
    expect(parseSpend("120,000")).toBe(1_20_000); // international grouping is fine too
  });

  it("refuses more than the ₹10 crore cap (LIMITS.maxCardSpend) with its own reason", () => {
    expect(LIMITS.maxCardSpend).toBe(10_00_00_000);
    expect(parseSpend("100000000")).toBe(100_000_000);
    expect(parseSpend("100000001")).toEqual({ error: "too-large" });
  });
});
