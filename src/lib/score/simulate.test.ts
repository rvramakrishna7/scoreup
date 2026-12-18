import { describe, expect, it } from "vitest";
import { REPORTING_INTERVAL_DAYS, SIMULATION_POINTS, UTILISATION_TARGET_PCT } from "@/config/assumptions";
import { atTarget, nextReportingDate, simulateCycle, type CycleCard } from "./simulate";

// Ananya's mock cards: ₹3L at 40%, ₹2L at 40%.
const ananya = (after: [number, number]): CycleCard[] => [
  { limit: 3_00_000, balanceBefore: 1_20_000, balanceAfter: after[0] },
  { limit: 2_00_000, balanceBefore: 80_000, balanceAfter: after[1] },
];
const noActions = { paidOnTime: false, disputeResolved: false };

describe("simulation settings (SPEC section 7, illustrative)", () => {
  it("uses the SPEC points, the 30% common-guidance target and a 14-day interval", () => {
    expect(SIMULATION_POINTS).toEqual({ allCardsAtTarget: 12, utilisationReduced: 5, paidOnTime: 5, disputeResolved: 25 });
    expect(UTILISATION_TARGET_PCT).toBe(30);
    expect(REPORTING_INTERVAL_DAYS).toBe(14);
  });
});

describe("atTarget (integer rupees, no float edge)", () => {
  it("counts exactly 30% as at target", () => {
    expect(atTarget(30_000, 1_00_000)).toBe(true);
    expect(atTarget(30_001, 1_00_000)).toBe(false);
    expect(atTarget(3, 10)).toBe(true); // 0.1 * 3 <= 0.3 is false in floats
  });
});

describe("simulateCycle", () => {
  it("no actions: +0, no band cross", () => {
    const r = simulateCycle({ score: 735, cards: ananya([1_20_000, 80_000]), ...noActions });
    expect(r).toMatchObject({ before: 735, after: 735, change: 0, crossedInto: null });
    expect(r.parts).toEqual([]);
  });

  it("cards already at target and nothing paid down: +0 (doing nothing earns nothing)", () => {
    const farhan = [{ limit: 1_50_000, balanceBefore: 30_000, balanceAfter: 30_000 }];
    expect(simulateCycle({ score: 702, cards: farhan, ...noActions }).change).toBe(0);
  });

  it("paying every card down to target: +12", () => {
    const r = simulateCycle({ score: 700, cards: ananya([90_000, 60_000]), ...noActions });
    expect(r.parts).toEqual([{ id: "allCardsAtTarget", points: 12 }]);
  });

  it("paying down but a card still above target: +5", () => {
    const r = simulateCycle({ score: 735, cards: ananya([1_00_000, 80_000]), ...noActions });
    expect(r.parts).toEqual([{ id: "utilisationReduced", points: 5 }]);
  });

  it("weights by limit: a small card down and a big card up is not a reduction", () => {
    const cards = [
      { limit: 10_000, balanceBefore: 9_000, balanceAfter: 5_000 },
      { limit: 5_00_000, balanceBefore: 1_50_000, balanceAfter: 3_00_000 },
    ];
    expect(simulateCycle({ score: 700, cards, ...noActions }).change).toBe(0);
  });

  it("same total spread differently: no points", () => {
    const cards = [
      { limit: 1_00_000, balanceBefore: 50_000, balanceAfter: 40_000 },
      { limit: 1_00_000, balanceBefore: 40_000, balanceAfter: 50_000 },
    ];
    expect(simulateCycle({ score: 700, cards, ...noActions }).change).toBe(0);
  });

  it("works for a card over its limit", () => {
    const over = (after: number) => [{ limit: 1_00_000, balanceBefore: 1_20_000, balanceAfter: after }];
    expect(simulateCycle({ score: 700, cards: over(90_000), ...noActions }).change).toBe(5);
    expect(simulateCycle({ score: 700, cards: over(30_000), ...noActions }).change).toBe(12);
  });

  it("no cards: no utilisation points", () => {
    expect(simulateCycle({ score: 702, cards: [], ...noActions }).change).toBe(0);
  });

  it("month paid on time: +5; dispute resolved: +25", () => {
    expect(simulateCycle({ score: 700, cards: [], paidOnTime: true, disputeResolved: false }).change).toBe(5);
    expect(simulateCycle({ score: 702, cards: [], paidOnTime: false, disputeResolved: true }).change).toBe(25);
  });

  it("gains points without crossing a band", () => {
    const r = simulateCycle({ score: 700, cards: [], paidOnTime: true, disputeResolved: false });
    expect(r).toMatchObject({ after: 705, crossedInto: null });
  });

  it("Ananya 735 → 752 with both actions, crossing into 750 to 799 (mockup)", () => {
    const r = simulateCycle({ score: 735, cards: ananya([75_000, 60_000]), paidOnTime: true, disputeResolved: false });
    expect(r).toMatchObject({ before: 735, after: 752, change: 17 });
    expect(r.bandBefore.id).toBe("700-749");
    expect(r.bandAfter.id).toBe("750-799");
    expect(r.crossedInto?.id).toBe("750-799");
  });

  it("caps at 900; at 900 nothing changes", () => {
    const one = [{ limit: 1_00_000, balanceBefore: 50_000, balanceAfter: 10_000 }];
    const r = simulateCycle({ score: 890, cards: one, paidOnTime: true, disputeResolved: true });
    expect(r).toMatchObject({ after: 900, change: 10 });
    expect(simulateCycle({ score: 900, cards: [], paidOnTime: true, disputeResolved: false })).toMatchObject({
      change: 0,
      crossedInto: null,
    });
  });

  it("rejects bad input", () => {
    const bad = (card: Partial<CycleCard>) => [{ limit: 1_00_000, balanceBefore: 10_000, balanceAfter: 10_000, ...card }];
    expect(() => simulateCycle({ score: 700, cards: bad({ balanceAfter: -1 }), ...noActions })).toThrow();
    expect(() => simulateCycle({ score: 700, cards: bad({ balanceAfter: 0.5 }), ...noActions })).toThrow();
    expect(() => simulateCycle({ score: 700, cards: bad({ limit: 0 }), ...noActions })).toThrow();
    expect(() => simulateCycle({ score: 700, cards: bad({ balanceBefore: Number.NaN }), ...noActions })).toThrow();
    expect(() => simulateCycle({ score: 700, cards: bad({ limit: Number.POSITIVE_INFINITY }), ...noActions })).toThrow();
    expect(() => simulateCycle({ score: 950, cards: [], ...noActions })).toThrow();
    expect(() => simulateCycle({ score: 735.5, cards: [], ...noActions })).toThrow();
  });
});

describe("nextReportingDate (calendar date in India, estimate)", () => {
  it("is 14 days after today's date in IST", () => {
    expect(nextReportingDate(new Date("2026-12-18T10:00:00Z"))).toBe("2027-01-01");
  });

  it("uses the IST date late in the evening (UTC is still the day before)", () => {
    // 20:00 UTC on 18 Dec is 01:30 IST on 19 Dec.
    expect(nextReportingDate(new Date("2026-12-18T20:00:00Z"))).toBe("2027-01-02");
  });

  it("crosses month ends correctly", () => {
    expect(nextReportingDate(new Date("2027-02-20T06:00:00Z"))).toBe("2027-03-06");
  });
});
