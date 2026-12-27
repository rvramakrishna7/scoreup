// Mock personas (PRD section 4). Fictional people, fictional lenders, no real identifiers.
// Later tasks read cards and payment history from here (report items come with T-011).

export type PersonaId = "P1" | "P2" | "P3";

export type MockCard = { id: string; name: string; limit: number; balance: number; dueDay: number };

export type MockLoan = {
  lender: string;
  outstanding: number;
  /** The persona's current rate, in % a year, at the default repo rate (6.00%): Rohit 6.00 + 3.35, Ananya and Farhan 6.00 + 2.65 (PRD section 4, v0.8). */
  rate: number;
  tenureYearsLeft: number;
  /** Day of the month the EMI is due (mock, COPY.md N-102). */
  emiDueDay: number;
};

/** Oldest month first. "late" is a payment made after the due date. */
export type PaymentMonth = "on_time" | "late";

export type Persona = {
  id: PersonaId;
  name: string;
  score: number;
  /** One line for the persona card. */
  situation: string;
  loan: MockLoan;
  cards: MockCard[];
  paymentHistory: PaymentMonth[];
  /** True if the mock credit report has an error to check (F5). */
  reportHasErrors?: boolean;
};

export const PERSONAS: readonly Persona[] = [
  {
    id: "P1",
    name: "Rohit",
    score: 680,
    situation: "Cards about 70% used and one late payment. Big rupee gap.",
    loan: { lender: "Example Bank (mock)", outstanding: 45_00_000, rate: 9.35, tenureYearsLeft: 18, emiDueDay: 7 },
    cards: [
      { id: "p1-c1", name: "Card A", limit: 2_00_000, balance: 1_50_000, dueDay: 5 },
      { id: "p1-c2", name: "Card B", limit: 1_00_000, balance: 60_000, dueDay: 18 },
    ],
    paymentHistory: ["on_time", "on_time", "on_time", "late", "on_time", "on_time"],
  },
  {
    id: "P2",
    name: "Ananya",
    score: 735,
    situation: "Cards about 40% used. Close to the 750 band.",
    loan: { lender: "Sample Housing Finance (mock)", outstanding: 50_00_000, rate: 8.65, tenureYearsLeft: 20, emiDueDay: 5 },
    cards: [
      { id: "p2-c1", name: "Card A", limit: 3_00_000, balance: 1_20_000, dueDay: 12 },
      { id: "p2-c2", name: "Card B", limit: 2_00_000, balance: 80_000, dueDay: 25 },
    ],
    paymentHistory: ["on_time", "on_time", "on_time", "on_time", "on_time", "on_time"],
  },
  {
    id: "P3",
    name: "Farhan",
    score: 728,
    situation: "His report shows a loan that is not his and a closed card as open.",
    loan: { lender: "Demo Bank (mock)", outstanding: 38_00_000, rate: 8.65, tenureYearsLeft: 15, emiDueDay: 10 },
    cards: [{ id: "p3-c1", name: "Card A", limit: 1_50_000, balance: 30_000, dueDay: 8 }],
    paymentHistory: ["on_time", "on_time", "on_time", "on_time", "on_time", "on_time"],
    reportHasErrors: true,
  },
];

export const PERSONA_IDS = PERSONAS.map((p) => p.id);

export function getPersona(id: PersonaId): Persona {
  const p = PERSONAS.find((x) => x.id === id);
  if (!p) throw new RangeError(`unknown persona ${String(id)}`);
  return p;
}
