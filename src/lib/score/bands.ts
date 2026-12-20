import { rates, type Assumptions, type BandId } from "@/config/assumptions";

export const SCORE_MIN = 300;
export const SCORE_MAX = 900;

export type Band = { id: BandId; label: string; min: number; max: number };

// Lowest to highest. Ranges touch with no gaps and cover 300 to 900.
export const BANDS: readonly Band[] = [
  { id: "below650", label: "Below 650", min: 300, max: 649 },
  { id: "650-699", label: "650 to 699", min: 650, max: 699 },
  { id: "700-749", label: "700 to 749", min: 700, max: 749 },
  { id: "750-799", label: "750 to 799", min: 750, max: 799 },
  { id: "800+", label: "800+", min: 800, max: 900 },
];

function assertScore(score: number) {
  if (!Number.isInteger(score) || score < SCORE_MIN || score > SCORE_MAX) {
    throw new RangeError(`score must be a whole number from ${SCORE_MIN} to ${SCORE_MAX}`);
  }
}

export function bandFor(score: number): Band {
  assertScore(score);
  return BANDS.find((b) => score <= b.max)!;
}

export function nextBand(score: number): Band | null {
  const i = BANDS.indexOf(bandFor(score));
  return BANDS[i + 1] ?? null;
}

/** Points needed to reach the next band, or null in the top band. */
export function pointsToNextBand(score: number): number | null {
  const next = nextBand(score);
  return next ? next.min - score : null;
}

export function rateForScore(score: number, assumptions: Assumptions): number {
  return rates(assumptions).bandRates[bandFor(score).id];
}

/** The better band a score moved into since the start score, or null. */
export function crossedBand(startScore: number, score: number): Band | null {
  const from = bandFor(startScore);
  const to = bandFor(score);
  return BANDS.indexOf(to) > BANDS.indexOf(from) ? to : null;
}
