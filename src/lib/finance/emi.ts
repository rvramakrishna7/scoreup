// Monthly EMI with the standard reducing-balance formula:
// EMI = P·r·(1+r)^n / ((1+r)^n − 1), r = annual rate / 1200.
// Returns the exact value; round only for display.
export function emi(principal: number, annualRatePct: number, months: number): number {
  if (!Number.isFinite(principal) || principal <= 0) throw new RangeError("principal must be > 0");
  if (!Number.isFinite(annualRatePct) || annualRatePct < 0) throw new RangeError("rate must be >= 0");
  if (!Number.isInteger(months) || months <= 0) throw new RangeError("months must be a whole number > 0");

  if (annualRatePct === 0) return principal / months;
  const r = annualRatePct / 1200;
  const growth = (1 + r) ** months;
  return (principal * r * growth) / (growth - 1);
}
