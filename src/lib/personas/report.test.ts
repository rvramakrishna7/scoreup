import { describe, expect, it } from "vitest";
import { PERSONAS, getPersona } from "./personas";
import { findReportItem, reportFor } from "./report";

// Mock credit reports (COPY.md N-301, N-302). Fictional lenders only (D-045).
describe("reportFor", () => {
  it("P3 Farhan: home loan, the wrong personal loan, two cards (one closed but shown open), one enquiry", () => {
    const r = reportFor(getPersona("P3"));
    expect(r.map((i) => [i.id, i.section, i.name, i.shownStatus, i.suspicious !== null])).toEqual([
      ["p3-hl", "loans", "Home loan · Demo Bank (mock)", "Open · paid on time", false],
      ["p3-pl", "loans", "Personal loan · Example Finance (mock)", "Open", true],
      ["p3-c1", "cards", "Card A · Demo Bank (mock)", "Open", false],
      ["p3-oc", "cards", "Old Card · Sample Bank (mock)", "Open", true],
      ["p3-enq", "enquiries", "Home loan enquiry · Demo Bank (mock) · Jan 2026", "", false],
    ]);
    expect(r.find((i) => i.id === "p3-pl")!.amount).toBe(2_00_000);
    expect(r.find((i) => i.id === "p3-hl")!.amount).toBe(38_00_000); // P3's mock loan
  });

  it("P3's suspicious items carry the COPY.md reasons and the step-1 mark to offer", () => {
    const r = reportFor(getPersona("P3"));
    expect(r.find((i) => i.id === "p3-pl")!.suspicious).toEqual({
      reason: "Looks wrong: you have no loan with this lender in your records.",
      mark: "not-mine",
    });
    expect(r.find((i) => i.id === "p3-oc")!.suspicious).toEqual({
      reason: "Looks wrong: you closed this card in Mar 2025, but it shows as open.",
      mark: "wrong-status",
    });
  });

  it("P1 and P2: their own loan and cards, all correct, one enquiry each", () => {
    for (const id of ["P1", "P2"] as const) {
      const p = getPersona(id);
      const r = reportFor(p);
      expect(r.filter((i) => i.section === "cards")).toHaveLength(p.cards.length);
      expect(r.filter((i) => i.section === "enquiries")).toHaveLength(1);
      expect(r.every((i) => i.suspicious === null)).toBe(true);
    }
  });

  it("agrees with the persona flag used by the plan (one source of truth check)", () => {
    for (const p of PERSONAS) expect(reportFor(p).some((i) => i.suspicious), p.id).toBe(Boolean(p.reportHasErrors));
  });

  it("uses no lender name without the (mock) marker", () => {
    for (const p of PERSONAS) for (const i of reportFor(p)) expect(i.name).toMatch(/\(mock\)/);
  });
});

describe("removesWrongLoan (SPEC section 7: +25 only for removing a wrong loan)", () => {
  it("only P3's Example Finance loan", () => {
    const flagged = PERSONAS.flatMap((p) => reportFor(p)).filter((i) => i.removesWrongLoan);
    expect(flagged.map((i) => i.id)).toEqual(["p3-pl"]);
  });
});

describe("findReportItem", () => {
  it("finds a suspicious item of the persona, and nothing else", () => {
    expect(findReportItem(getPersona("P3"), "p3-pl")?.name).toBe("Personal loan · Example Finance (mock)");
    expect(findReportItem(getPersona("P3"), "p3-hl")).toBeNull(); // not suspicious
    expect(findReportItem(getPersona("P2"), "p3-pl")).toBeNull(); // other persona
    expect(findReportItem(getPersona("P3"), "nope")).toBeNull();
  });
});
