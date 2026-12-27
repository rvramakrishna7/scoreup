import { LIMITS, UTILISATION_TARGET_PCT } from "@/config/assumptions";
import type { Persona } from "@/lib/personas/personas";

// Card utilisation for the plan (PRD F4). Whole rupees only. The 30% target is common
// guidance, not a rule; it lives in src/config/assumptions.ts.

/** Share of the limit used, as a whole percent (can pass 100 when over the limit). */
export function utilisationPct(spend: number, limit: number): number {
  return Math.round((spend * 100) / limit);
}

/** Most you can owe and still be at the target: rounded down, so it agrees with atTarget(). */
export function targetBalance(limit: number): number {
  return Math.floor((limit * UTILISATION_TARGET_PCT) / 100);
}

/** Rupees to pay to bring this card to the target, 0 if already there. */
export function payToTarget(spend: number, limit: number): number {
  return Math.max(0, spend - targetBalance(limit));
}

export type CardMeter = {
  id: string;
  name: string;
  limit: number;
  spend: number;
  pct: number;
  payToTarget: number;
  /** True if the spend is the user's edit, not the persona's mock balance. */
  edited: boolean;
};

export function cardMeters(persona: Persona, spends: Record<string, number>): CardMeter[] {
  return persona.cards.map((c) => {
    const edited = Object.hasOwn(spends, c.id);
    const spend = edited ? spends[c.id] : c.balance;
    const toPay = payToTarget(spend, c.limit);
    // Over the target, round up: 30.4% shows as 31%, never "30% used" next to "Pay ₹400".
    const pct = toPay > 0 ? Math.ceil((spend * 100) / c.limit) : utilisationPct(spend, c.limit);
    return { id: c.id, name: c.name, limit: c.limit, spend, pct, payToTarget: toPay, edited };
  });
}

export type SpendError = { error: "format" | "too-large" };

/** Plain digits, Indian grouping (1,20,000) or international grouping (120,000). */
const SPEND_FORMAT = /^(\d+|\d{1,2}(,\d{2})*,\d{3}|\d{1,3}(,\d{3})+)$/;

/** Whole rupees from a text field, or the reason it is not valid. */
export function parseSpend(text: string): number | SpendError {
  const t = text.trim();
  if (!SPEND_FORMAT.test(t)) return { error: "format" };
  const n = Number(t.replaceAll(",", ""));
  return n <= LIMITS.maxCardSpend ? n : { error: "too-large" };
}
