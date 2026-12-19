"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { NeedPersona } from "@/components/NeedPersona";
import { StepShell } from "@/components/StepShell";
import { DISPUTE_ISSUES } from "@/lib/events/catalog";
import { flushEvents, track } from "@/lib/events/track";
import { getPersona } from "@/lib/personas/personas";
import { findReportItem } from "@/lib/personas/report";
import { useAppStore, useHydrated } from "@/lib/store/store";

// PRD F5 step 2: issue type and what proof is usually needed. The proof lines (COPY.md
// C-316 to C-319) are [VERIFY] until T-021, so the approved fallback shows for now.

type Issue = (typeof DISPUTE_ISSUES)[number];

export const ISSUE_LABELS: Record<Issue, string> = {
  "not-mine": "It is not mine",
  "wrong-status": "The status is wrong (for example, closed shown as open)",
  "wrong-amount": "The amount is wrong",
  duplicate: "It appears twice",
};

const isIssue = (x: string | null): x is Issue => (DISPUTE_ISSUES as readonly string[]).includes(x ?? "");

/** Remounts the view when the item or mark changes, so the preselected issue follows the URL. */
export function IssueRoute() {
  const params = useSearchParams();
  const itemId = params.get("item") ?? "";
  const mark = params.get("mark");
  return <IssueView key={`${itemId}:${mark}`} itemId={itemId} mark={mark} />;
}

function IssueView({ itemId, mark }: { itemId: string; mark: string | null }) {
  const hydrated = useHydrated();
  const personaId = useAppStore((s) => s.personaId);
  const router = useRouter();
  const [issue, setIssue] = useState<Issue>(isIssue(mark) ? mark : "not-mine");
  const [submitting, setSubmitting] = useState(false);

  if (!hydrated) return <div className="min-h-[60vh]" aria-busy="true" />;
  if (!personaId) return <NeedPersona />;

  const item = findReportItem(getPersona(personaId), itemId);
  if (!item) {
    return (
      <StepShell step={2} of={3} backHref="/report">
        <p>That item is not flagged in this mock report.</p>
        <Link href="/report" className="self-start underline underline-offset-4">
          Back to the report
        </Link>
      </StepShell>
    );
  }

  return (
    <StepShell step={2} of={3} backHref="/report">
      <h1 id="issue-question" className="text-2xl font-black tracking-tight">
        What is wrong with {item.name}?
      </h1>
      <form
        data-testid="issue-form"
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (submitting) return; // one event per confirm, even on a double tap
          setSubmitting(true);
          track("dispute_item_flagged", { issue });
          // Send now: the next step may load as a new page, and queued events must not wait.
          void flushEvents();
          router.push(`/report/help?item=${item.id}&issue=${issue}`);
        }}
      >
        <fieldset aria-labelledby="issue-question" className="flex flex-col gap-2">
          {DISPUTE_ISSUES.map((id) => (
            <label key={id} className="flex min-h-11 items-center gap-3 rounded-xl bg-surface px-4 py-2 text-sm">
              <input type="radio" name="issue" value={id} checked={issue === id} onChange={() => setIssue(id)} className="size-5 accent-white" />
              {ISSUE_LABELS[id]}
            </label>
          ))}
        </fieldset>
        <section aria-labelledby="proof-heading" className="flex flex-col gap-1 rounded-2xl bg-surface p-4">
          <h2 id="proof-heading" className="font-bold">
            What bureaus often ask for
          </h2>
          <p className="text-sm text-muted">Ask the bureau what proof it needs.</p>
        </section>
        <button type="submit" disabled={submitting} className="min-h-12 rounded-full bg-lime px-5 text-sm font-extrabold text-ink">
          Confirm issue
        </button>
      </form>
    </StepShell>
  );
}
