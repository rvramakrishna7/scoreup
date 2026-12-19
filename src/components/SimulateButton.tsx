"use client";

import { useState } from "react";
import { UTILISATION_TARGET_PCT } from "@/config/assumptions";
import { track } from "@/lib/events/track";
import type { CycleResult } from "@/lib/score/simulate";

// PRD F4, T-015: "Simulate next update". Illustrative, labelled "Simulation" (F8).

const PART_LABELS: Record<string, string> = {
  allCardsAtTarget: `Cards at or under ${UTILISATION_TARGET_PCT}%`,
  utilisationReduced: "Card use reduced",
  paidOnTime: "Paid on time",
  disputeResolved: "Wrong loan removed",
};

export function SimulateButton({ onSimulate }: { onSimulate: () => CycleResult }) {
  const [result, setResult] = useState<CycleResult | null>(null);
  return (
    <section aria-labelledby="sim-heading" className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
      <h2 id="sim-heading" className="sr-only">
        Simulate the next score update
      </h2>
      <p className="text-sm text-muted">
        Moves this demo one reporting cycle forward and adds the points for actions marked done. Illustrative, not a
        bureau model.
      </p>
      <button
        type="button"
        onClick={() => {
          const r = onSimulate();
          track("score_update_simulated", { delta: r.change, bandCrossed: r.crossedInto !== null });
          setResult(r);
        }}
        className="min-h-11 self-start rounded-full border border-white/30 px-5 text-sm font-semibold"
      >
        Simulate next update
      </button>
      <div data-testid="sim-result" role="status" className="flex flex-col gap-1">
        {result && (
          <>
            <p>
              <span className="font-mono text-lg font-bold">
                Simulated score: {result.after} (▲ {result.change})
              </span>{" "}
              <span className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-muted">Simulation</span>
            </p>
            {result.parts.length > 0 ? (
              <p className="text-sm text-muted">{result.parts.map((p) => `${PART_LABELS[p.id]}: +${p.points}`).join(" · ")}</p>
            ) : (
              <p className="text-sm text-muted">No actions marked done this cycle, so the simulated score did not change.</p>
            )}
            {result.crossedInto && <p className="text-sm font-semibold text-lime">New band: {result.crossedInto.label}</p>}
          </>
        )}
      </div>
    </section>
  );
}
