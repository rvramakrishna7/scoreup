"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { metricRows, METRIC_FLOWS } from "@/lib/caseStudy/metrics";
import type { Flow } from "@/lib/events/catalog";
import { STEP_LABELS } from "@/lib/funnel/definitions";
import { InlineCode } from "@/components/InlineCode";

// PRD F9 metrics: live, aggregate counts read from GET /api/funnel in the browser (last 30 IST
// days, the API default), the same stored events and ordered query as /funnel. Read from the
// browser like /funnel, so the page never blocks on the database and both use one connection
// (D-049).

type Metrics = ReturnType<typeof metricRows>;

async function load(signal: AbortSignal): Promise<Metrics | null> {
  const results = await Promise.all(
    METRIC_FLOWS.map(async (flow) => {
      const res = await fetch(`/api/funnel?flow=${flow}`, {
        signal,
        cache: "no-store",
      });
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as {
        steps: { name: string; users: number }[];
      };
      return [flow, body.steps] as const;
    }),
  );
  return metricRows(
    Object.fromEntries(results) as Record<
      Flow,
      { name: string; users: number }[]
    >,
  );
}

export function CaseStudyMetrics() {
  const [m, setM] = useState<Metrics | null | "loading">("loading");
  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal).then(setM, () => {
      if (!ctrl.signal.aborted) setM(null);
    });
    return () => ctrl.abort();
  }, []);
  const seeFunnel = (
    <Link href="/funnel" className="underline underline-offset-4">
      See the funnel
    </Link>
  );
  return (
    // One live region that stays mounted, so the loaded or error state is announced.
    <div
      role="status"
      aria-live="polite"
      aria-busy={m === "loading"}
      className="min-h-40"
    >
      {m === "loading" ? null : m === null ? (
        <div data-testid="case-study-metrics" className="flex flex-col gap-2">
          <p>Funnel data is not available right now. Try again later.</p>
          <p className="text-sm">{seeFunnel}</p>
        </div>
      ) : (
        <div data-testid="case-study-metrics" className="flex flex-col gap-4">
          <p className="text-sm text-muted">
            Live counts, last 30 days, anonymous events only. {seeFunnel}
          </p>
          <div className="flex flex-col gap-1 rounded-2xl border border-lime/40 bg-surface p-4">
            <p
              data-testid="key-conversion"
              className="font-mono text-4xl font-black"
            >
              {m.key}
            </p>
            <p className="text-sm">{STEP_LABELS.sure_review_requested}</p>
          </div>
          {m.key === 0 && m.rows.every((r) => r.from === 0) && (
            <p className="text-sm text-muted">No events yet.</p>
          )}
          <dl className="grid gap-3 sm:grid-cols-2">
            {m.rows.map((r) => (
              <div
                key={r.id}
                data-testid="metric"
                className="flex flex-col gap-1 rounded-2xl bg-surface p-4"
              >
                <dt className="font-semibold">{r.name}</dt>
                <dd className="font-mono text-lg">
                  {r.to} of {r.from}
                  {r.pct !== null && ` (${r.pct}%)`}
                </dd>
                <dd className="text-sm text-muted">
                  <InlineCode text={r.definition} />
                </dd>
                {r.note && <dd className="text-sm text-muted">{r.note}</dd>}
              </div>
            ))}
            <div
              data-testid="metric-dropoff"
              className="flex flex-col gap-1 rounded-2xl bg-surface p-4"
            >
              <dt className="font-semibold">Drop-off per step</dt>
              <dd className="text-sm text-muted">
                Drop-off per step for every flow.
              </dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}
