"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Flow } from "@/lib/events/catalog";
import { flushEvents, useTrackOnce } from "@/lib/events/track";
import { addDays, istToday } from "@/lib/funnel/dates";
import { FLOW_NAMES, FLOW_ORDER, funnelFor } from "@/lib/funnel/definitions";
import type { FunnelStepCount } from "@/lib/funnel/query";
import { useAppStore, useHydrated } from "@/lib/store/store";
import { FunnelChart } from "./FunnelChart";

// F7. Reads GET /api/funnel from the browser, so the page never blocks on the database.
// Copy approved by the owner on 2026-12-19 (D-042).

const RANGES = [
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
] as const;

/** Longest wait for my waiting events before the funnel is read anyway. */
const FLUSH_WAIT_MS = 3_000;

type Result = { status: "loading" } | { status: "error" } | { status: "ok"; steps: FunnelStepCount[]; sample: boolean };

export function FunnelView() {
  const hydrated = useHydrated();
  const anonId = useAppStore((s) => s.anonId);
  const [flow, setFlow] = useState<Flow>("review");
  const [days, setDays] = useState<number>(30);
  const [mine, setMine] = useState(false);
  const [sample, setSample] = useState(false);
  const [result, setResult] = useState<Result>({ status: "loading" });

  useTrackOnce("funnel_viewed", hydrated, { mine: false, sample: false });

  useEffect(() => {
    if (!hydrated) return;
    const ctrl = new AbortController();
    const to = istToday();
    const from = addDays(to, -(days - 1));
    const params = new URLSearchParams({ flow, from, to, mine: mine ? "1" : "0", sample: sample ? "1" : "0" });
    (async () => {
      setResult({ status: "loading" });
      try {
        // Send my waiting events first, so "Only my session" includes my latest clicks,
        // but never wait more than FLUSH_WAIT_MS for them.
        if (mine) await Promise.race([flushEvents(), new Promise((r) => setTimeout(r, FLUSH_WAIT_MS))]);
        const res = await fetch(`/api/funnel?${params}`, {
          headers: mine ? { "x-scoreup-anon": anonId } : {},
          signal: ctrl.signal,
          cache: "no-store",
        });
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { steps: FunnelStepCount[]; sample: boolean };
        setResult({ status: "ok", steps: body.steps, sample: body.sample });
      } catch {
        if (!ctrl.signal.aborted) setResult({ status: "error" });
      }
    })();
    return () => ctrl.abort();
  }, [hydrated, flow, days, mine, sample, anonId]);

  const def = funnelFor(flow);
  const keyConversion = flow === "review" ? def.steps.at(-1)?.name : undefined;
  const empty = result.status === "ok" && (result.steps[0]?.users ?? 0) === 0;
  // Controls wait for hydration: a change made before React takes over would be lost.
  const off = !hydrated;

  return (
    <div className="flex flex-col gap-6 py-6 md:py-10">
      <header className="flex max-w-2xl flex-col gap-2">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Funnel</h1>
        <p className="text-sm text-muted">
          Live counts from this demo&apos;s anonymous usage events. Counts only: no ids and no
          individual timelines. A person counts at a step only if they did the step before it first.
        </p>
        <Link href="/case-study" className="self-start text-sm underline underline-offset-4">
          Case study
        </Link>
      </header>

      <div className="grid gap-4 rounded-2xl bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">Flow</span>
          <select
            value={flow}
            onChange={(e) => setFlow(e.target.value as Flow)}
            disabled={off}
            className="min-h-11 rounded-lg border border-white/20 bg-bg px-3 disabled:opacity-40"
          >
            {FLOW_ORDER.map((f) => (
              <option key={f} value={f}>
                {FLOW_NAMES[f]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">Date range</span>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            disabled={off || sample}
            aria-describedby={sample ? "sample-hint" : undefined}
            className="min-h-11 rounded-lg border border-white/20 bg-bg px-3 disabled:opacity-40"
          >
            {RANGES.map((r) => (
              <option key={r.days} value={r.days}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm sm:self-end">
          <input
            type="checkbox"
            checked={mine}
            disabled={off || sample}
            aria-describedby={sample ? "sample-hint" : undefined}
            onChange={(e) => setMine(e.target.checked)}
            className="size-5 accent-white disabled:opacity-40"
          />
          <span className="font-semibold">Only my session</span>
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm sm:self-end">
          <input
            type="checkbox"
            checked={sample}
            disabled={off}
            onChange={(e) => {
              setSample(e.target.checked);
              if (e.target.checked) setMine(false);
            }}
            className="size-5 accent-white disabled:opacity-40"
          />
          <span className="font-semibold">Sample data</span>
        </label>
        {sample && (
          <p id="sample-hint" className="text-xs text-muted sm:col-span-2 lg:col-span-4">
            Date range and Only my session are off while Sample data is on.
          </p>
        )}
      </div>

      <section aria-labelledby="flow-heading" className="flex flex-col gap-3">
        <h2 id="flow-heading" className="text-lg font-bold">
          {FLOW_NAMES[flow]}
        </h2>
        {/* One live region that is always in the page, so screen readers hear each change. It sits
            under the flow heading, so a message that arrives with the data does not push the
            heading down (layout shift, T-025). */}
        <div role="status" aria-live="polite" className="flex flex-col gap-3 empty:hidden">
          {sample && (
            <p data-testid="sample-banner" className="rounded-xl border border-orange/60 px-4 py-3 text-sm">
              <strong>Sample data</strong>: made-up counts to show the layout. Not real users, and never
              mixed with real events.
            </p>
          )}
          {result.status === "error" && (
            <p data-testid="funnel-error" className="rounded-xl border border-white/20 px-4 py-3 text-sm text-muted">
              Funnel data is not available right now. Try again later.
            </p>
          )}
          {empty && (
            <p data-testid="funnel-empty" className="rounded-xl border border-white/20 px-4 py-3 text-sm text-muted">
              No events in this range yet{mine ? " from this browser" : ""}. Use the app, then come back here.
            </p>
          )}
        </div>
        {/* Steps stay visible at 0, so an empty funnel still shows what is counted. */}
        {/* Only the chart's placeholder is busy, so the messages above are announced as they
            arrive; the chart replaces it as a new element, which is not a layout shift. */}
        {result.status === "ok" && <FunnelChart steps={result.steps} keyConversion={keyConversion} />}
        {result.status === "loading" && <div className="min-h-40" aria-busy="true" />}
      </section>
    </div>
  );
}
