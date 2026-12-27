import { rates, type Assumptions } from "@/config/assumptions";
import { bandFor, nextBand, pointsToNextBand, rateForScore, type Band } from "@/lib/score/bands";
import { saving, type Saving } from "./savings";

export type RupeeGap = {
  band: Band;
  next: Band | null;
  pointsToNext: number | null;
  /** The user's own rate if set, otherwise their band's rate. */
  currentRate: number;
  /** The rate we assume for the current score band. */
  bandRate: number;
  nextRate: number | null;
  /** True when the user's own rate is above their band's assumed rate. */
  aboveBandRate: boolean;
  /**
   * What reaching the next band is worth over the remaining tenure: from the lower of
   * the user's rate and the band rate, to the next band's rate. Null in the top band or
   * when the next band would not lower the rate. A rate above the band rate is not
   * counted, because the score is not what holds it up.
   */
  saving: Saving | null;
};

// PRD F2 and F8 (honest numbers). Pure.
export function rupeeGap(score: number, a: Assumptions): RupeeGap {
  const band = bandFor(score);
  const next = nextBand(score);
  const bandRate = rateForScore(score, a);
  const r = rates(a);
  const currentRate = r.currentRate ?? bandRate;
  const nextRate = next ? r.bandRates[next.id] : null;
  const from = Math.min(currentRate, bandRate);
  return {
    band,
    next,
    pointsToNext: pointsToNextBand(score),
    currentRate,
    bandRate,
    nextRate,
    aboveBandRate: currentRate > bandRate,
    saving:
      nextRate !== null && nextRate < from
        ? saving(a.loanAmount, from, nextRate, Math.round(a.tenureYears * 12))
        : null,
  };
}
