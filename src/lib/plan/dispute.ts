import { SIMULATION_POINTS, type Assumptions } from "@/config/assumptions";
import { repriceOffer } from "@/lib/finance/reprice";
import { bandFor, nextBand, type Band } from "@/lib/score/bands";

// PRD F5 step 3: estimated score once a wrong loan is removed (SPEC section 7, +25 one time)
// and its rupee effect via F2 (repriceOffer), labelled as an estimate in the UI.

const MAX_SCORE = 900;

export type DisputeOutcome =
  /** The fix crosses into a better band: C-405. */
  | { kind: "crossed"; gain: number; after: number; band: Band; saving: number }
  /** Still in the same band: C-406, with the points still needed and that band's saving. */
  | { kind: "same-band"; gain: number; after: number; band: Band; pointsMore: number; next: Band; saving: number }
  /** No better band, or its rate is not lower than the loan's: no rupee line. */
  | { kind: "none"; gain: number; after: number };

export function disputeOutcome(score: number, a: Assumptions): DisputeOutcome {
  const gain = SIMULATION_POINTS.disputeResolved;
  const after = Math.min(MAX_SCORE, score + gain);
  const crossed = repriceOffer(after, score, a);
  if (crossed) return { kind: "crossed", gain, after, band: crossed.toBand, saving: crossed.saving.totalInterestDiff };
  const next = nextBand(after);
  const atNext = next ? repriceOffer(next.min, score, a) : null;
  if (!next || !atNext) return { kind: "none", gain, after };
  return { kind: "same-band", gain, after, band: bandFor(after), pointsMore: next.min - after, next, saving: atNext.saving.totalInterestDiff };
}
