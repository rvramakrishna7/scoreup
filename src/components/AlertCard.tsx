"use client";

import { TrackOnce, track } from "@/lib/events/track";

// PRD F4, T-015: Sure handoff when the score is within 30 points of the next band.

export function AlertCard({
  points,
  threshold,
  band,
  enabled,
  onEnable,
}: {
  points: number;
  threshold: number;
  band: string;
  enabled: boolean;
  onEnable: () => void;
}) {
  return (
    <section data-testid="alert-card" aria-labelledby="alert-heading" className="flex flex-col gap-3 rounded-2xl border border-lime/40 bg-surface p-4">
      {!enabled && <TrackOnce name="sure_alert_offered" />}
      <h2 id="alert-heading" className="font-bold">
        Sure will tell you when you cross {threshold}
      </h2>
      {enabled ? (
        <p role="status" className="text-sm">
          Alert on. In the real app, Sure would tell you when you cross {threshold}. Demo: nothing was sent to Sure.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted">
            You are {points} points from the {band} band. Sure can let you know when you get there, so you can ask for a
            better rate.
          </p>
          <button
            type="button"
            onClick={() => {
              track("sure_alert_enabled");
              onEnable();
            }}
            className="min-h-11 self-start rounded-full bg-lime px-5 text-sm font-extrabold text-ink"
          >
            Turn on the Sure alert
          </button>
          <p className="text-xs text-muted">Demo: nothing is sent to Sure.</p>
        </>
      )}
    </section>
  );
}
