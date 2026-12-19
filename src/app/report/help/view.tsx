"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef } from "react";
import { NeedPersona } from "@/components/NeedPersona";
import { StepShell } from "@/components/StepShell";
import { DISPUTE_ISSUES } from "@/lib/events/catalog";
import { track, useTrackOnce } from "@/lib/events/track";
import { formatRupees } from "@/lib/finance/format";
import { getPersona } from "@/lib/personas/personas";
import { findReportItem } from "@/lib/personas/report";
import { disputeOutcome } from "@/lib/plan/dispute";
import { useAppStore, useHydrated } from "@/lib/store/store";
import { ISSUE_LABELS } from "../issue/view";

// PRD F5 step 3: summary, estimated score after the fix and its rupee effect (F2, estimate),
// the Sure button, and a mock status tracker. C-413 (30-day rule) is [VERIFY], so not shown.

type Issue = (typeof DISPUTE_ISSUES)[number];
const isIssue = (x: string | null): x is Issue => (DISPUTE_ISSUES as readonly string[]).includes(x ?? "");
const STATUS = ["Raised", "Under review", "Resolved"] as const;

export function HelpRoute() {
  const params = useSearchParams();
  return <HelpView itemId={params.get("item") ?? ""} issue={params.get("issue")} />;
}

function HelpView({ itemId, issue }: { itemId: string; issue: string | null }) {
  const hydrated = useHydrated();
  const personaId = useAppStore((s) => s.personaId);
  const score = useAppStore((s) => s.score);
  const assumptions = useAppStore((s) => s.assumptions);
  const requested = useAppStore((s) => s.disputeHelpRequested);
  const requestDisputeHelp = useAppStore((s) => s.requestDisputeHelp);
  const sent = useRef(false);

  const item = personaId ? findReportItem(getPersona(personaId), itemId) : null;
  const valid = item !== null && isIssue(issue);
  useTrackOnce("dispute_issue_confirmed", hydrated && valid);

  if (!hydrated) return <div className="min-h-[60vh]" aria-busy="true" />;
  if (!personaId) return <NeedPersona />;
  if (!item || !isIssue(issue)) {
    return (
      <StepShell step={3} of={3} backHref="/report">
        <p>That item is not flagged in this mock report.</p>
        <Link href="/report" className="self-start underline underline-offset-4">
          Back to the report
        </Link>
      </StepShell>
    );
  }

  const o = disputeOutcome(score, assumptions);

  return (
    <StepShell step={3} of={3} backHref={`/report/issue?item=${item.id}&mark=${issue}`}>
      <div data-testid="dispute-help" className="flex flex-col gap-5">
        <section aria-labelledby="summary-heading" className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
          <h1 id="summary-heading" className="text-2xl font-black tracking-tight">
            Summary
          </h1>
          <p className="font-semibold">
            {item.name}: {ISSUE_LABELS[issue]}
          </p>
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-lg font-bold">Estimated score after the fix: {o.after}</span>
            <span className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-muted">Estimate</span>
          </p>
          {o.kind === "crossed" && (
            <p className="text-sm">
              That moves you to the {o.band.label} band: about {formatRupees(o.saving)} less interest over the loan
              (estimate).
            </p>
          )}
          {o.kind === "same-band" && (
            <p className="text-sm">
              Still in the {o.band.label} band, so no rate change from this alone. {o.pointsMore} more points reach{" "}
              {o.next.label}, worth about {formatRupees(o.saving)} over the loan (estimate).
            </p>
          )}
          <Link href="/dashboard#assumptions" className="self-start text-sm underline underline-offset-4">
            How we calculated this
          </Link>
        </section>

        <p role="status" className="text-sm">
          {requested
            ? "Noted. In the real app, Sure's team would raise this with the bureau and follow it up with you. Demo: nothing was sent to Sure."
            : ""}
        </p>

        {requested ? (
          <section aria-labelledby="status-heading" className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
            <h2 id="status-heading" className="sr-only">
              Dispute status
            </h2>
            <ol aria-label="Dispute status" className="flex flex-wrap gap-2">
              {STATUS.map((s, i) => (
                <li
                  key={s}
                  aria-current={i === 0 ? "step" : undefined}
                  className={`rounded-full px-3 py-1 text-sm ${i === 0 ? "bg-lime font-bold text-ink" : "border border-white/20 text-muted"}`}
                >
                  {s}
                </li>
              ))}
            </ol>
            <p className="text-xs text-muted">Mock status for the demo.</p>
            <Link href="/review/details" className="self-start text-sm font-semibold underline underline-offset-4">
              Once it is fixed, let Sure review your rate
            </Link>
          </section>
        ) : (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                if (sent.current) return; // one request per tap, even on a double tap
                sent.current = true;
                track("sure_dispute_help_requested", { scoreGain: o.after - score });
                requestDisputeHelp();
              }}
              className="min-h-12 rounded-full bg-lime px-5 text-sm font-extrabold text-ink"
            >
              Let Sure&apos;s team raise and follow up this dispute
            </button>
            <p className="text-xs text-muted">Demo: nothing is sent to Sure.</p>
          </div>
        )}
      </div>
    </StepShell>
  );
}
