"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { NeedPersona } from "@/components/NeedPersona";
import { StepShell } from "@/components/StepShell";
import { useTrackOnce } from "@/lib/events/track";
import { formatRupees } from "@/lib/finance/format";
import { getPersona } from "@/lib/personas/personas";
import { reportFor, type ReportItem } from "@/lib/personas/report";
import { useAppStore, useHydrated } from "@/lib/store/store";

// PRD F5 step 1: the mock report, with suspicious items highlighted and a reason.

const SECTIONS = [
  { id: "loans", label: "Loans" },
  { id: "cards", label: "Cards" },
  { id: "enquiries", label: "Enquiries" },
] as const;

export function ReportView() {
  const hydrated = useHydrated();
  const personaId = useAppStore((s) => s.personaId);
  const router = useRouter();
  const items = personaId ? reportFor(getPersona(personaId)) : [];
  const anyFlagged = items.some((i) => i.suspicious);
  // D-046: a dispute starts only when step 1 opens with a flagged item.
  useTrackOnce("dispute_started", hydrated && anyFlagged);

  // T-028: the eyebrow and heading are in the server HTML (the LCP); what depends on the
  // saved state renders after hydration, under the same heading element.
  const top = (
    <>
      <p className="text-sm text-muted">Check my report</p>
      <h1 className="text-3xl font-black tracking-tight">Your mock credit report</h1>
    </>
  );
  if (!hydrated || !personaId)
    return (
      <StepShell step={1} of={3}>
        {top}
        {hydrated ? <NeedPersona headingLevel={2} /> : <div className="min-h-svh" aria-busy="true" />}
      </StepShell>
    );
  const flag = (i: ReportItem, mark: string) => router.push(`/report/issue?item=${i.id}&mark=${mark}`);

  return (
    <StepShell step={1} of={3}>
      {top}
      <p id="report-mock-note" className="text-sm text-muted">Mock report items. ScoreUp never pulls a real report and does not file anything with a bureau.</p>
      {/* C-310, checked in T-021 against the Sure blog "hidden loans in your name". */}
      {anyFlagged && (
        <p data-testid="report-errors-note" className="text-sm text-muted">
          Errors like these can lower a score until the bureau corrects them.
        </p>
      )}
      {!anyFlagged && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-green/60 p-4">
          <p className="font-semibold">No issues found in this mock report.</p>
          <Link href="/plan" className="text-sm underline underline-offset-4">
            Back to your plan
          </Link>
        </div>
      )}
      <div data-testid="report-items" data-mock-data="report-mock-note" className="flex flex-col gap-5">
        {SECTIONS.map((sec) => (
          <section key={sec.id} aria-labelledby={`sec-${sec.id}`} className="flex flex-col gap-2">
            <h2 id={`sec-${sec.id}`} className="text-sm font-bold tracking-wide text-muted uppercase">
              {sec.label}
            </h2>
            <ul className="flex flex-col gap-2">
              {items
                .filter((i) => i.section === sec.id)
                .map((i) => (
                  <li
                    key={i.id}
                    data-testid={i.suspicious ? "report-item-flagged" : "report-item"}
                    className={`flex flex-col gap-2 rounded-2xl bg-surface p-4 ${i.suspicious ? "border border-orange/70" : ""}`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold">{i.name}</span>
                      {i.amount !== null && <span className="font-mono text-sm">{formatRupees(i.amount)}</span>}
                    </div>
                    {i.shownStatus && <span className="text-sm text-muted">{i.shownStatus}</span>}
                    {i.suspicious && (
                      <>
                        <p className="text-sm text-orange">{i.suspicious.reason}</p>
                        <div className="flex flex-wrap gap-2">
                          {(["not-mine", "wrong-status"] as const).map((mark) => (
                            <button
                              key={mark}
                              type="button"
                              onClick={() => flag(i, mark)}
                              className={`min-h-11 rounded-full px-4 text-sm font-semibold ${
                                mark === i.suspicious!.mark ? "bg-lime text-ink" : "border border-white/30"
                              }`}
                            >
                              {mark === "not-mine" ? "Not mine" : "Wrong status"}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </StepShell>
  );
}
