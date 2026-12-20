"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NeedPersona } from "@/components/NeedPersona";
import { StepShell } from "@/components/StepShell";
import { flushEvents, track, useTrackOnce } from "@/lib/events/track";
import { formatRupees } from "@/lib/finance/format";
import { getPersona } from "@/lib/personas/personas";
import { findReportItem } from "@/lib/personas/report";
import { disputeOutcome } from "@/lib/plan/dispute";
import { useAppStore, useHydrated } from "@/lib/store/store";
import { ISSUE_LABELS, isIssue } from "@/lib/personas/issues";

// PRD F5 step 3: summary, estimated score after the fix and its rupee effect (F2, estimate),
// the Sure button, and a mock status tracker. C-413 (30-day rule) was verified in T-021
// (RBI/2023-24/72) and is shown with its source.
// The estimate shows only for removing the wrong loan (SPEC section 7); the stored request
// (disputeHelpRequested) belongs to that item, other items keep it for this visit (D-048).
const STATUS = ["Raised", "Under review", "Resolved"] as const;
const RBI_COMPLAINT_RULE = "https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12554&Mode=0";

export function HelpRoute() {
  const params = useSearchParams();
  return <HelpView itemId={params.get("item") ?? ""} issue={params.get("issue")} />;
}

function HelpView({ itemId, issue }: { itemId: string; issue: string | null }) {
  const hydrated = useHydrated();
  const personaId = useAppStore((s) => s.personaId);
  const score = useAppStore((s) => s.score);
  const assumptions = useAppStore((s) => s.assumptions);
  const storedRequest = useAppStore((s) => s.disputeHelpRequested);
  const requestDisputeHelp = useAppStore((s) => s.requestDisputeHelp);
  const sent = useRef(false);
  const statusRef = useRef<HTMLHeadingElement>(null);
  const [justRequested, setJustRequested] = useState(false);

  const item = personaId ? findReportItem(getPersona(personaId), itemId) : null;
  const valid = item !== null && isIssue(issue);
  const requested = justRequested || (item?.removesWrongLoan === true && storedRequest);
  // Step 3 opening counts once; a reload after the request does not count it again.
  useTrackOnce("dispute_issue_confirmed", hydrated && valid && !requested);
  // The button goes away on the tap: move keyboard focus to the new status section.
  useEffect(() => {
    if (justRequested) statusRef.current?.focus();
  }, [justRequested]);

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

  const o = item.removesWrongLoan && issue === "not-mine" ? disputeOutcome(score, assumptions) : null;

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
          {o && (
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-lg font-bold">Estimated score after the fix: {o.after}</span>
              <span className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-muted">Estimate</span>
            </p>
          )}
          {o?.kind === "crossed" && (
            <p className="text-sm">
              That moves you to the {o.band.label} band: about <span data-key-number="">{formatRupees(o.saving)}</span> less interest over the loan
              (estimate).
            </p>
          )}
          {o?.kind === "same-band" && (
            <p className="text-sm">
              Still in the {o.band.label} band, so no rate change from this alone. {o.pointsMore} more points reach{" "}
              {o.next.label}, worth about <span data-key-number="">{formatRupees(o.saving)}</span> over the loan (estimate).
            </p>
          )}
          {o && o.kind !== "none" && (
            <Link href="/dashboard#assumptions" className="self-start text-sm underline underline-offset-4">
              How we calculated this
            </Link>
          )}
        </section>

        <p role="status" className="text-sm">
          {requested
            ? "Noted. In the real app, Sure's team would raise this with the bureau and follow it up with you. Demo: nothing was sent to Sure."
            : ""}
        </p>

        {requested ? (
          <section data-testid="dispute-status" aria-labelledby="status-heading" className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
            <h2 id="status-heading" ref={statusRef} tabIndex={-1} className="sr-only">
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
            {/* C-413: a quoted rule with its source, not a number from the assumptions (D-051). */}
            <p data-testid="dispute-rule" data-quoted-record className="text-xs text-muted">
              RBI rules: a credit report complaint should be resolved within 30 days of filing, or you get ₹100 for
              each day of delay.{" "}
              <a
                href={RBI_COMPLAINT_RULE}
                target="_blank"
                rel="noopener noreferrer"
                className="text-white underline underline-offset-4"
              >
                RBI circular
              </a>
            </p>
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
                track("sure_dispute_help_requested", { scoreGain: o ? o.after - score : 0 });
                void flushEvents(); // the last funnel step: send now, not on the next page hide
                if (item.removesWrongLoan) requestDisputeHelp();
                setJustRequested(true);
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
