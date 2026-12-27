"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { pointsToNextBand, nextBand, SCORE_MIN } from "@/lib/score/bands";
import { BandBar } from "./BandBar";

// Score with an 800 ms count-up (SPEC section 8). Screen readers get only the final value.
// With reduced motion the final value shows at once.
export function ScoreCard({ score, label, crossed = false }: { score: number; label: string; crossed?: boolean }) {
  const reduce = useReducedMotion();
  const [counted, setCounted] = useState(SCORE_MIN);
  // Count from the last score shown (300 on first load), so a later score change counts on.
  const from = useRef(SCORE_MIN);
  const shown = reduce ? score : counted;

  useEffect(() => {
    if (reduce) return;
    const controls = animate(from.current, score, {
      duration: 0.8,
      ease: "easeOut",
      onUpdate: (v) => setCounted(Math.round(v)),
    });
    return () => {
      controls.stop();
      from.current = score;
    };
  }, [score, reduce]);

  const next = nextBand(score);
  const points = pointsToNextBand(score);

  return (
    <section aria-labelledby="score-heading" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 sm:p-6">
      <h2 id="score-heading" className="text-sm font-semibold text-muted">
        Credit score
      </h2>
      <p className="flex items-baseline gap-3">
        <span className="sr-only">{score}</span>
        <span
          data-testid="score"
          data-count-to={score}
          aria-hidden="true"
          className="font-mono text-6xl font-bold tabular-nums"
        >
          {shown}
        </span>
        <span data-testid="score-label" className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-muted">
          {label}
        </span>
      </p>
      <BandBar score={score} crossed={crossed} />
      <p data-testid="points-to-next" className="text-sm text-muted">
        {next && points !== null ? `${points} points to ${next.min}` : "You are in the top band"}
      </p>
    </section>
  );
}
