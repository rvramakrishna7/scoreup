import type { Persona } from "./personas";

// Mock credit reports for F5 (COPY.md N-301, N-302). Fictional lenders only (D-045).
// ScoreUp never pulls a real report.

export type StepOneMark = "not-mine" | "wrong-status";

export type ReportItem = {
  id: string;
  section: "loans" | "cards" | "enquiries";
  name: string;
  /** Outstanding amount in rupees for loans, null otherwise. */
  amount: number | null;
  /** Status as the mock report shows it ("" for enquiries). */
  shownStatus: string;
  /** Why it looks wrong and which step-1 button fits, or null. */
  suspicious: { reason: string; mark: StepOneMark } | null;
  /** Removing it is the one fix with a score estimate (SPEC section 7: +25, a wrong loan). */
  removesWrongLoan: boolean;
};

type Draft = Omit<ReportItem, "removesWrongLoan">;
const WRONG_LOANS = new Set(["p3-pl"]);

function farhanReport(p: Persona): Draft[] {
  return [
    { id: "p3-hl", section: "loans", name: `Home loan · ${p.loan.lender}`, amount: p.loan.outstanding, shownStatus: "Open · paid on time", suspicious: null },
    {
      id: "p3-pl",
      section: "loans",
      name: "Personal loan · Example Finance (mock)",
      amount: 2_00_000,
      shownStatus: "Open",
      suspicious: { reason: "Looks wrong: you have no loan with this lender in your records.", mark: "not-mine" },
    },
    ...p.cards.map((c) => ({ id: c.id, section: "cards" as const, name: `${c.name} · ${p.loan.lender}`, amount: null, shownStatus: "Open", suspicious: null })),
    {
      id: "p3-oc",
      section: "cards",
      name: "Old Card · Sample Bank (mock)",
      amount: null,
      shownStatus: "Open",
      suspicious: { reason: "Looks wrong: you closed this card in Mar 2025, but it shows as open.", mark: "wrong-status" },
    },
    { id: "p3-enq", section: "enquiries", name: `Home loan enquiry · ${p.loan.lender} · Jan 2026`, amount: null, shownStatus: "", suspicious: null },
  ];
}

function cleanReport(p: Persona): Draft[] {
  const key = p.id.toLowerCase();
  return [
    { id: `${key}-hl`, section: "loans", name: `Home loan · ${p.loan.lender}`, amount: p.loan.outstanding, shownStatus: "Open", suspicious: null },
    ...p.cards.map((c) => ({ id: c.id, section: "cards" as const, name: `${c.name} · ${p.loan.lender}`, amount: null, shownStatus: "Open", suspicious: null })),
    { id: `${key}-enq`, section: "enquiries", name: `Home loan enquiry · ${p.loan.lender} · Jan 2026`, amount: null, shownStatus: "", suspicious: null },
  ];
}

export function reportFor(p: Persona): ReportItem[] {
  return (p.id === "P3" ? farhanReport(p) : cleanReport(p)).map((i) => ({ ...i, removesWrongLoan: WRONG_LOANS.has(i.id) }));
}

/** A flagged item of this persona's report, or null (unknown or not flagged). */
export function findReportItem(p: Persona, id: string): ReportItem | null {
  return reportFor(p).find((i) => i.id === id && i.suspicious !== null) ?? null;
}
