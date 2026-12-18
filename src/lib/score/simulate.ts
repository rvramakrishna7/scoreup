import { SIMULATION_POINTS, UTILISATION_TARGET } from "@/config/assumptions";
import { BANDS, SCORE_MAX, bandFor, type Band } from "./bands";

export type CycleInput = {
  score: number;
  /** Per card, balance / limit at the start of the cycle (0 to 1+). */
  utilisationBefore: number[];
  /** Per card, the same cards after the user's planned payments. */
  utilisationAfter: number[];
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

const isRatio = (x: number) => Number.isFinite(x) && x >= 0;

// One simulated reporting cycle (SPEC section 7). Illustrative and labelled "simulation".
export function simulateCycle(input: CycleInput): CycleResult {
  const { score, utilisationBefore: ub, utilisationAfter: ua } = input;
  if (ub.length !== ua.length) throw new RangeError("before and after must list the same cards");
  if (![...ub, ...ua].every(isRatio)) throw new RangeError("utilisation must be a ratio >= 0");

  const parts: CyclePart[] = [];
  if (ua.length > 0) {
    const total = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
    if (ua.every((u) => u <= UTILISATION_TARGET)) {
      parts.push({ id: "allCardsAtTarget", points: SIMULATION_POINTS.allCardsAtTarget });
    } else if (total(ua) < total(ub)) {
      parts.push({ id: "utilisationReduced", points: SIMULATION_POINTS.utilisationReduced });
    }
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

/** Lenders report every fortnight (RBI/2024-25/60): the next update is an estimate, today + 14 days. */
export function nextReportingDate(today: Date): Date {
  return new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
}
