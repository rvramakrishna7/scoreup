import { describe, expect, it } from "vitest";
import { bandFor } from "@/lib/score/bands";
import { PERSONAS, getPersona } from "./personas";

describe("personas (PRD section 4, mock data only)", () => {
  it("has P1 Rohit 680, P2 Ananya 735, P3 Farhan 728", () => {
    expect(PERSONAS.map((p) => [p.id, p.name, p.score])).toEqual([
      ["P1", "Rohit", 680],
      ["P2", "Ananya", 735],
      ["P3", "Farhan", 728],
    ]);
  });

  it("gives each a valid score, a situation and a mock home loan", () => {
    for (const p of PERSONAS) {
      expect(() => bandFor(p.score)).not.toThrow();
      expect(p.situation.length).toBeGreaterThan(10);
      expect(p.loan.outstanding).toBeGreaterThan(0);
      expect(p.loan.tenureYearsLeft).toBeGreaterThan(0);
    }
  });

  it("matches the PRD situations: P1 ~70% utilisation with a late payment, P2 ~40%", () => {
    const util = (id: "P1" | "P2" | "P3") => {
      const cards = getPersona(id).cards;
      return cards.reduce((s, c) => s + c.balance, 0) / cards.reduce((s, c) => s + c.limit, 0);
    };
    expect(util("P1")).toBeCloseTo(0.7, 1);
    expect(getPersona("P1").paymentHistory).toContain("late");
    expect(util("P2")).toBeCloseTo(0.4, 1);
  });

  it("contains no real-looking personal identifiers", () => {
    const text = JSON.stringify(PERSONAS);
    expect(text).not.toMatch(/[A-Z]{5}\d{4}[A-Z]/); // PAN shape
    expect(text).not.toMatch(/\b[6-9]\d{9}\b/); // Indian mobile number shape
    expect(text).not.toMatch(/@/); // email
  });

  it("throws for an unknown id", () => {
    expect(() => getPersona("P9" as never)).toThrow();
  });
});
