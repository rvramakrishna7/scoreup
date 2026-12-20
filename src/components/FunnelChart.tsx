import type { FunnelStepCount } from "@/lib/funnel/query";

// Steps as horizontal bars, width relative to step 1. Counts only, no ids (F7).
// Copy approved by the owner on 2026-12-19 (D-042).

const fmt = (n: number) => n.toLocaleString("en-IN");

export function FunnelChart({ steps, keyConversion }: { steps: FunnelStepCount[]; keyConversion?: string }) {
  const top = Math.max(steps[0]?.users ?? 0, 1);
  return (
    <ol data-testid="funnel-steps" className="stagger flex flex-col gap-3">
      {steps.map((s, i) => {
        const isKey = s.name === keyConversion;
        return (
          <li
            key={s.name}
            data-testid={isKey ? "key-conversion" : undefined}
            className={`flex flex-col gap-2 rounded-2xl bg-surface p-4 ${isKey ? "border border-white/30" : ""}`}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="flex min-w-0 flex-col">
                <span className="text-xs text-muted">
                  Step {i + 1}
                  {isKey ? " · key conversion" : ""}
                </span>
                <span data-testid="step-label" className="font-semibold">
                  {s.label}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span data-testid="step-users" className="font-mono text-2xl font-bold">
                  {fmt(s.users)}
                </span>
                <span className="text-xs text-muted">users</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded bg-white/10" aria-hidden="true">
              <div className="h-full rounded bg-green" style={{ width: `${(s.users / top) * 100}%` }} />
            </div>
            {/* With nobody at the step before, a drop % would mean nothing. */}
            {i > 0 && steps[i - 1].users > 0 && (
              <p data-testid="step-drop" className="text-xs text-muted">
                {s.dropPct}% dropped after the step before
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
