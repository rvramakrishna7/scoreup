import { describe, expect, it } from "vitest";
import { SIMULATION_POINTS, UTILISATION_TARGET } from "@/config/assumptions";
import { nextReportingDate, simulateCycle } from "./simulate";

const base = { utilisationBefore: [0.4, 0.4], utilisationAfter: [0.4, 0.4], paidOnTime: false, disputeResolved: false };

describe("simulation settings (SPEC section 7, illustrative)", () => {
  it("uses the SPEC points and the 30% common-guidance target", () => {
    expect(SIMULATION_POINTS).toEqual({ allCardsAtTarget: 12, utilisationReduced: 5, paidOnTime: 5, disputeResolved: 25 });
    expect(UTILISATION_TARGET).toBe(0.3);
  });
});

describe("simulateCycle", () => {
  it("no actions: +0, no band cross", () => {
    const r = simulateCycle({ ...base, score: 735 });
    expect(r).toMatchObject({ before: 735, after: 735, change: 0, crossedInto: null });
    expect(r.parts).toEqual([]);
  });

  it("every card at or below target: +12", () => {
    const r = simulateCycle({ ...base, score: 700, utilisationAfter: [0.3, 0.1] });
    expect(r.change).toBe(12);
    expect(r.parts).toEqual([{ id: "allCardsAtTarget", points: 12 }]);
  });

  it("utilisation reduced but a card still above target: +5", () => {
    const r = simulateCycle({ ...base, score: 680, utilisationBefore: [0.75, 0.6], utilisationAfter: [0.5, 0.6] });
    expect(r.parts).toEqual([{ id: "utilisationReduced", points: 5 }]);
  });

  it("utilisation not reduced: no utilisation points", () => {
    const r = simulateCycle({ ...base, score: 680, utilisationBefore: [0.5], utilisationAfter: [0.55] });
    expect(r.change).toBe(0);
  });

  it("cards already at target before any action still count as at target", () => {
    expect(simulateCycle({ ...base, score: 702, utilisationBefore: [0.2], utilisationAfter: [0.2] }).change).toBe(12);
  });

  it("no cards: no utilisation points", () => {
    expect(simulateCycle({ ...base, score: 702, utilisationBefore: [], utilisationAfter: [] }).change).toBe(0);
  });

  it("month paid on time: +5; dispute resolved: +25", () => {
    expect(simulateCycle({ ...base, score: 700, paidOnTime: true }).change).toBe(5);
    expect(simulateCycle({ ...base, score: 702, disputeResolved: true }).change).toBe(25);
  });

  it("Ananya 735 → 752 with both actions, crossing into 750 to 799 (mockup)", () => {
    const r = simulateCycle({ ...base, score: 735, utilisationAfter: [0.25, 0.3], paidOnTime: true });
    expect(r).toMatchObject({ before: 735, after: 752, change: 17 });
    expect(r.bandBefore.id).toBe("700-749");
    expect(r.bandAfter.id).toBe("750-799");
    expect(r.crossedInto?.id).toBe("750-799");
  });

  it("caps at 900", () => {
    const r = simulateCycle({ ...base, score: 890, utilisationAfter: [0.1, 0.1], paidOnTime: true, disputeResolved: true });
    expect(r.after).toBe(900);
    expect(r.change).toBe(10);
  });

  it("rejects bad ratios", () => {
    expect(() => simulateCycle({ ...base, score: 700, utilisationAfter: [-0.1] })).toThrow();
    expect(() => simulateCycle({ ...base, score: 700, utilisationBefore: [0.4], utilisationAfter: [0.4, 0.2] })).toThrow();
  });
});

describe("nextReportingDate (fortnightly, RBI/2024-25/60, estimate)", () => {
  it("is 14 days after today", () => {
    expect(nextReportingDate(new Date("2026-12-18T10:00:00Z")).toISOString().slice(0, 10)).toBe("2027-01-01");
  });
});
