import { UTILISATION_TARGET_PCT } from "@/config/assumptions";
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
    return {
      id: c.id,
      name: c.name,
      limit: c.limit,
      spend,
      pct: utilisationPct(spend, c.limit),
      payToTarget: payToTarget(spend, c.limit),
      edited,
    };
  });
}

/** ₹10 crore: a typo guard far above any mock card limit. */
export const MAX_SPEND = 10_00_00_000;

/** Whole rupees from a text field ("1,20,000" is fine), or null if not valid. */
export function parseSpend(text: string): number | null {
  const t = text.trim().replaceAll(",", "");
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n <= MAX_SPEND ? n : null;
}
