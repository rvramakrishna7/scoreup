// The only place for the product name and the demo label (D-008, AGENTS.md conventions).
const name = "ScoreUp";
const chip = "Demo for Sure";
const disclaimer = `${chip} · not an official Sure product`;

export const brand = {
  name,
  chip,
  disclaimer,
  footer: `${name} · ${disclaimer} · Mock data only`,
  description:
    "See what a better credit score is worth on your home loan, in rupees. A demo concept for Sure.",
} as const;
