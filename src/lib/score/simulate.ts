import { REPORTING_INTERVAL_DAYS, SIMULATION_POINTS, UTILISATION_TARGET_PCT } from "@/config/assumptions";
import { BANDS, SCORE_MAX, bandFor, type Band } from "./bands";

/** One card in whole rupees: balance at the start of the cycle and after planned payments. */
export type CycleCard = { limit: number; balanceBefore: number; balanceAfter: number };

export type CycleInput = {
  score: number;
  cards: CycleCard[];
  paidOnTime: boolean;
  disputeResolved: boolean;
};

export type CyclePart = { id: keyof typeof SIMULATION_POINTS; points: number };

export type CycleResult = {
  before: number;
  after: number;
  change: number;
  parts: CyclePart[];
  bandBefore: Band;
  bandAfter: Band;
  /** The band entered if this cycle crossed into a better one. */
  crossedInto: Band | null;
};

const wholeRupees = (x: number) => Number.isInteger(x) && x >= 0;

/** Integer check, no floats: balance / limit <= target %. */
export function atTarget(balance: number, limit: number): boolean {
  return balance * 100 <= limit * UTILISATION_TARGET_PCT;
}

// One simulated reporting cycle (SPEC section 7). Illustrative and labelled "simulation".
// Utilisation points need an action this cycle: overall utilisation (total balance over
// total limit) must go down. Then +12 if every card ends at or below target, else +5.
// Doing nothing earns nothing, even for cards already at target (D-032).
export function simulateCycle(input: CycleInput): CycleResult {
  const { score, cards } = input;
  for (const c of cards) {
    if (!wholeRupees(c.balanceBefore) || !wholeRupees(c.balanceAfter) || !wholeRupees(c.limit) || c.limit === 0) {
      throw new RangeError("card limit and balances must be whole rupees, limit > 0");
    }
  }
  bandFor(score); // validates the score

  const parts: CyclePart[] = [];
  const totalBefore = cards.reduce((s, c) => s + c.balanceBefore, 0);
  const totalAfter = cards.reduce((s, c) => s + c.balanceAfter, 0);
  if (cards.length > 0 && totalAfter < totalBefore) {
    parts.push(
      cards.every((c) => atTarget(c.balanceAfter, c.limit))
        ? { id: "allCardsAtTarget", points: SIMULATION_POINTS.allCardsAtTarget }
        : { id: "utilisationReduced", points: SIMULATION_POINTS.utilisationReduced },
    );
  }
  if (input.paidOnTime) parts.push({ id: "paidOnTime", points: SIMULATION_POINTS.paidOnTime });
  if (input.disputeResolved) parts.push({ id: "disputeResolved", points: SIMULATION_POINTS.disputeResolved });

  const bandBefore = bandFor(score);
  const after = Math.min(SCORE_MAX, score + parts.reduce((s, p) => s + p.points, 0));
  const bandAfter = bandFor(after);
  return {
    before: score,
    after,
    change: after - score,
    parts,
    bandBefore,
    bandAfter,
    crossedInto: BANDS.indexOf(bandAfter) > BANDS.indexOf(bandBefore) ? bandAfter : null,
  };
}

const IST = "Asia/Kolkata";

/**
 * Estimated next bureau update as a calendar date "YYYY-MM-DD" in India:
 * today's date in IST plus the reporting interval. An estimate, never a promise.
 */
export function nextReportingDate(now: Date): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + REPORTING_INTERVAL_DAYS)).toISOString().slice(0, 10);
}
