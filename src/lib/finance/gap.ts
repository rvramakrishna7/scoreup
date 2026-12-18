import type { Assumptions } from "@/config/assumptions";
import { nextBand, pointsToNextBand, rateForScore, type Band } from "@/lib/score/bands";
import { bandFor } from "@/lib/score/bands";
import { saving, type Saving } from "./savings";

export type RupeeGap = {
  band: Band;
  next: Band | null;
  pointsToNext: number | null;
  /** The user's own rate if set, otherwise their band's rate. */
  currentRate: number;
  nextRate: number | null;
  /** Saving from moving to the next band's rate over the remaining tenure; null in the top band. */
  saving: Saving | null;
};

// What the next score band is worth on this loan (PRD F2). Pure.
export function rupeeGap(score: number, a: Assumptions): RupeeGap {
  const band = bandFor(score);
  const next = nextBand(score);
  const currentRate = a.currentRate ?? rateForScore(score, a);
  const nextRate = next ? a.bandRates[next.id] : null;
  return {
    band,
    next,
    pointsToNext: pointsToNextBand(score),
    currentRate,
    nextRate,
    saving:
      nextRate === null ? null : saving(a.loanAmount, currentRate, nextRate, Math.round(a.tenureYears * 12)),
  };
}
