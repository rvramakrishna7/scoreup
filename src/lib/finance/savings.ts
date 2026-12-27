import { emi } from "./emi";

export type Saving = {
  /** EMI at fromRate minus EMI at toRate, per month. Negative if toRate is higher. */
  emiDiff: number;
  /** Interest saved over the remaining tenure (emiDiff × months). */
  totalInterestDiff: number;
};

// What moving the remaining loan from one rate to another is worth, same tenure.
export function saving(principal: number, fromRate: number, toRate: number, months: number): Saving {
  const emiDiff = emi(principal, fromRate, months) - emi(principal, toRate, months);
  return { emiDiff, totalInterestDiff: emiDiff * months };
}
