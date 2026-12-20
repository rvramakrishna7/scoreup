import { rates, type Assumptions } from "@/config/assumptions";
import { BANDS, bandFor, rateForScore, type Band } from "@/lib/score/bands";
import { saving, type Saving } from "./savings";

export type RepriceOffer = {
  fromBand: Band;
  toBand: Band;
  /** The rate the loan pays now: the user's own rate, else the rate of the starting band. */
  currentRate: number;
  /** The assumed rate for the band the score is in now. */
  possibleRate: number;
  saving: Saving;
};

const months = (a: Assumptions) => Math.round(a.tenureYears * 12);
const loanRate = (startScore: number, a: Assumptions) => rates(a).currentRate ?? rateForScore(startScore, a);
const loanSpread = (startScore: number, a: Assumptions) => a.currentSpread ?? a.bandSpreads[bandFor(startScore).id];

/**
 * F3 nudge: the score has crossed into a better band than where the persona started, and the
 * new band's assumed rate is below the loan's rate. Otherwise null (no nudge). Pure.
 */
export function repriceOffer(score: number, startScore: number, a: Assumptions): RepriceOffer | null {
  const fromBand = bandFor(startScore);
  const toBand = bandFor(score);
  if (BANDS.indexOf(toBand) <= BANDS.indexOf(fromBand)) return null;
  const currentRate = loanRate(startScore, a);
  const possibleRate = rates(a).bandRates[toBand.id];
  if (possibleRate >= currentRate) return null;
  return { fromBand, toBand, currentRate, possibleRate, saving: saving(a.loanAmount, currentRate, possibleRate, months(a)) };
}

export type SwitchOffer = {
  currentRate: number;
  /** Assumed rate through a Sure partner lender (repo + partner spread), not a quote. */
  switchRate: number;
  yourSpread: number;
  partnerSpread: number;
  saving: Saving;
};

/** F3 switch card: moving the loan to a Sure partner lender's assumed rate, before switching fees. Null if not lower. */
export function switchOffer(a: Assumptions, startScore: number): SwitchOffer | null {
  const currentRate = loanRate(startScore, a);
  const { switchRate } = rates(a);
  if (switchRate >= currentRate) return null;
  return {
    currentRate,
    switchRate,
    yourSpread: loanSpread(startScore, a),
    partnerSpread: a.switchSpread,
    saving: saving(a.loanAmount, currentRate, switchRate, months(a)),
  };
}
