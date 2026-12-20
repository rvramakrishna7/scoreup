// Indian rupee formats (PRD: "₹4,20,000 and ₹4.2 lakh"). Display only: round here, never in math.
const grouped = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

/** 8.65%, 8.00%: rates always with two decimals, as in the PRD tables. */
export function formatRate(pct: number): string {
  return `${pct.toFixed(2)}%`;
}

/** ₹4,20,000 */
export function formatRupees(amount: number): string {
  const sign = amount < 0 ? "−" : "";
  return `${sign}₹${grouped.format(Math.abs(Math.round(amount)))}`;
}

/** ₹4.2 lakh, ₹1.3 crore; below ₹1 lakh the full amount. */
export function formatLakh(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "−" : "";
  if (abs >= 1_00_00_000) return `${sign}₹${oneDecimal.format(abs / 1_00_00_000)} crore`;
  if (abs >= 1_00_000) return `${sign}₹${oneDecimal.format(abs / 1_00_000)} lakh`;
  return formatRupees(amount);
}
