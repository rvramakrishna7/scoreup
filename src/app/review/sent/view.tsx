"use client";

import Link from "next/link";
import { useState } from "react";
import { NeedPersona } from "@/components/NeedPersona";
import { DemoStrip, StepShell } from "@/components/StepShell";
import { formatRupees } from "@/lib/finance/format";
import { switchOffer } from "@/lib/finance/reprice";
import { getPersona } from "@/lib/personas/personas";
import { useAppStore, useHydrated } from "@/lib/store/store";

const timeline = ["Request received", "Sure checks your loan and profile", "Sure asks your bank for a review"];

// F3 step 2: request received, then the "Bank said no?" switch card.
export function ReviewSentView() {
  const hydrated = useHydrated();
  const personaId = useAppStore((s) => s.personaId);
  const reviewRequested = useAppStore((s) => s.reviewRequested);
  const assumptions = useAppStore((s) => s.assumptions);
  const [switchAsked, setSwitchAsked] = useState(false);

  if (!hydrated) return <div className="min-h-[60vh]" aria-busy="true" />;
  if (!personaId) return <NeedPersona />;

  if (!reviewRequested) {
    return (
      <StepShell step={2} of={2} backHref="/dashboard">
        <h1 className="text-3xl font-black tracking-tight">No review requested yet</h1>
        <Link href="/review/details" className="self-start text-sm text-white underline underline-offset-4">
          Confirm your loan details
        </Link>
      </StepShell>
    );
  }

  const offer = switchOffer(assumptions, getPersona(personaId).score);

  return (
    <StepShell step={2} of={2}>
      <section data-testid="request-received" className="flex flex-col gap-2">
        <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-green text-lg font-bold">
          ✓
        </span>
        <h1 className="text-3xl font-black tracking-tight">Request received</h1>
        <p className="text-sm text-muted">
          In the real app, Sure&apos;s team would contact you and talk to your bank for you.
        </p>
      </section>

      <ol className="flex flex-col gap-2 text-sm">
        {timeline.map((t, i) => (
          <li key={t} className="flex gap-3">
            <span className={`mt-1.5 size-2 shrink-0 rounded-full ${i === 0 ? "bg-green" : "bg-white/25"}`} />
            <span className={i === 0 ? "text-white" : "text-muted"}>{t}</span>
          </li>
        ))}
      </ol>

      <DemoStrip>Demo: nothing was sent. No one will contact you.</DemoStrip>

      {offer && (
        <section aria-labelledby="switch-heading" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 sm:p-6">
          <h2 id="switch-heading" className="flex flex-col">
            <span className="text-sm text-muted">Bank said no?</span>
            <span className="text-lg font-bold">Sure can help you switch</span>
          </h2>
          <p data-testid="switch-saving" className="font-mono text-3xl font-bold text-white">
            {formatRupees(offer.saving.totalInterestDiff)}
          </p>
          <p className="text-sm text-muted">
            possible saving at {offer.switchRate}% · illustrative · before switching fees
          </p>
          {switchAsked ? (
            <p role="status" className="rounded-xl border border-green/50 px-3 py-2.5 text-sm">
              Noted. In the real app, Sure&apos;s team would compare lenders with you. Demo: nothing was sent.
            </p>
          ) : (
            <button
              type="button"
              onClick={() => setSwitchAsked(true)}
              className="flex min-h-12 items-center justify-center rounded-full border border-white/30 px-5 text-sm font-bold hover:border-white/60"
            >
              Explore a switch with Sure
            </button>
          )}
          <p className="text-xs text-muted">
            Switching has fees (processing, legal). Sure earns commissions from lending partners, but that does not
            change its recommendations.
          </p>
        </section>
      )}
    </StepShell>
  );
}
