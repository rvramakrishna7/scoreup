import { describe, expect, it } from "vitest";
import { SIMULATION_POINTS } from "@/config/assumptions";
import { getPersona } from "@/lib/personas/personas";
import { planActions } from "./actions";

const ids = (a: { id: string }[]) => a.map((x) => x.id);

// Points come from SPEC section 7 (src/config/assumptions.ts SIMULATION_POINTS).
describe("planActions (PRD F4: at most 3, ranked by estimated score impact)", () => {
  it("P2 Ananya: pay cards to target, pay on time, then reminders", () => {
    const a = planActions(getPersona("P2"), {});
    expect(ids(a)).toEqual(["reduce-utilisation", "paid-on-time", "due-date-reminder"]);
    expect(a.map((x) => x.points)).toEqual([SIMULATION_POINTS.allCardsAtTarget, SIMULATION_POINTS.paidOnTime, 0]);
    // Card A 30,000 + Card B 20,000 (see utilisation.test.ts) = 50,000.
    expect(a[0].title).toBe("Pay ₹50,000 towards your cards");
    // SPEC: 735 + 12 + 5 = 752 after one update with both actions.
    expect(735 + a[0].points + a[1].points).toBe(752);
  });

  it("P1 Rohit: pays 90,000 + 30,000 = 1,20,000", () => {
    const a = planActions(getPersona("P1"), {});
    expect(ids(a)).toEqual(["reduce-utilisation", "paid-on-time", "due-date-reminder"]);
    expect(a[0].title).toBe("Pay ₹1,20,000 towards your cards");
  });

  it("P3 Farhan: report check first (+25); card at 20% needs no pay-down", () => {
    const a = planActions(getPersona("P3"), {});
    expect(ids(a)).toEqual(["check-report", "paid-on-time", "due-date-reminder"]);
    expect(a[0].points).toBe(SIMULATION_POINTS.disputeResolved);
  });

  it("drops the pay-down once every edited card is at target", () => {
    const a = planActions(getPersona("P2"), { "p2-c1": 90_000, "p2-c2": 60_000 });
    expect(ids(a)).toEqual(["paid-on-time", "due-date-reminder"]);
  });

  it("follows the edited spends: only the card above target counts", () => {
    // Card A at 90,000 pays 0; Card B still pays 20,000.
    expect(planActions(getPersona("P2"), { "p2-c1": 90_000 })[0].title).toBe("Pay ₹20,000 towards your cards");
  });

  it("cuts to 3: report error and a card over target drop the reminder", () => {
    const p = { ...getPersona("P3"), cards: [{ id: "x", name: "Card X", limit: 1_00_000, balance: 50_000, dueDay: 1 }] };
    expect(ids(planActions(p, {}))).toEqual(["check-report", "reduce-utilisation", "paid-on-time"]);
  });

  it("the report check is done on its own page, so it cannot be marked done here", () => {
    const [check] = planActions(getPersona("P3"), {});
    expect(check.markable).toBe(false);
    expect(planActions(getPersona("P2"), {}).every((x) => x.markable)).toBe(true);
  });

  it("never shows more than 3 and every action has a one-line reason", () => {
    for (const id of ["P1", "P2", "P3"] as const) {
      const a = planActions(getPersona(id), {});
      expect(a.length).toBeLessThanOrEqual(3);
      for (const x of a) expect(x.reason).toMatch(/^[^\n]{10,140}$/);
    }
  });
});
