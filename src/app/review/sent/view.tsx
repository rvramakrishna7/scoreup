"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { NeedPersona } from "@/components/NeedPersona";
import { ReviewAside } from "@/components/ReviewAside";
import { DemoStrip, StepShell } from "@/components/StepShell";
import { roundRupees } from "@/lib/events/catalog";
import { TrackOnce, track } from "@/lib/events/track";
import { formatRate, formatRupees } from "@/lib/finance/format";
import { switchOffer } from "@/lib/finance/reprice";
import { getPersona } from "@/lib/personas/personas";
import { useAppStore, useHydrated } from "@/lib/store/store";

const timeline = ["Request received", "Sure checks your loan and profile", "Sure asks your bank for a review"];

// F3 step 2: request received, then the "If your bank says no" switch card (S-001, C-526).
export function ReviewSentView() {
  const hydrated = useHydrated();
  const personaId = useAppStore((s) => s.personaId);
  const reviewRequested = useAppStore((s) => s.reviewRequested);
  const assumptions = useAppStore((s) => s.assumptions);
  const score = useAppStore((s) => s.score);
  const [switchAsked, setSwitchAsked] = useState(false);
  const statusRef = useRef<HTMLParagraphElement>(null);

  if (!hydrated) return <div className="min-h-svh" aria-busy="true" />;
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
    <StepShell step={2} of={2} aside={<ReviewAside persona={getPersona(personaId)} score={score} assumptions={assumptions} sent />}>
      <section data-testid="request-received" className="flex flex-col gap-2">
        <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-green text-lg font-bold">
          ✓
        </span>
        <h1 className="text-3xl font-black tracking-tight">Request received</h1>
        <p data-testid="request-note" className="text-sm text-muted">
          In the real app, Sure&apos;s team would contact you.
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

      <DemoStrip>Demo: nothing was sent to Sure. No one will contact you.</DemoStrip>

      {offer && (
        <section aria-labelledby="switch-heading" className="flex flex-col gap-3 rounded-2xl bg-surface p-5 sm:p-6">
          <TrackOnce name="switch_offer_shown" props={{ savingRupees: roundRupees(offer.saving.totalInterestDiff) }} />
          {/* The label gives screen readers the pause the two visual lines give (S-001). */}
          <h2 id="switch-heading" aria-label="If your bank says no, Sure can help you switch" className="flex flex-col">
            <span className="text-sm text-muted">If your bank says no</span>
            <span className="text-lg font-bold">Sure can help you switch</span>
          </h2>
          <Link
            href="/dashboard#assumptions"
            data-testid="switch-saving"
            data-key-number=""
            className="self-start font-mono text-3xl font-bold text-white underline-offset-4 hover:underline"
          >
            {formatRupees(offer.saving.totalInterestDiff)}
          </Link>
          <p className="text-sm text-muted">
            possible saving at {formatRate(offer.switchRate)} · illustrative · before switching fees
          </p>
          <p data-testid="switch-spread" className="text-sm text-muted">
            An assumed rate through a Sure partner lender, not a quote: your spread {formatRate(offer.yourSpread)} →
            partner {formatRate(offer.partnerSpread)}.
          </p>
          {/* Kept mounted so screen readers announce the text when it is filled in. */}
          <p
            ref={statusRef}
            role="status"
            tabIndex={-1}
            className={switchAsked ? "rounded-xl border border-green/50 px-3 py-2.5 text-sm outline-none" : "sr-only"}
          >
            {switchAsked && "Noted. In the real app, Sure's team would compare lenders with you. Demo: nothing was sent to Sure."}
          </p>
          {!switchAsked && (
            <button
              type="button"
              onClick={() => {
                setSwitchAsked(true);
                track("sure_switch_requested");
                requestAnimationFrame(() => statusRef.current?.focus());
              }}
              className="flex min-h-12 items-center justify-center rounded-full border border-white/30 px-5 text-sm font-bold hover:border-white/60"
            >
              Explore a switch with Sure
            </button>
          )}
          {!switchAsked && (
            <p className="text-xs text-muted">Demo: nothing is sent to Sure.</p>
          )}
          <Link href="/dashboard#assumptions" className="self-start text-xs text-muted underline underline-offset-4">
            How we calculated this · Edit assumptions
          </Link>
          <p className="text-xs text-muted">
            Switching has fees (processing, legal). Sure earns commissions from lending partners, but that does not
            change its recommendations.
          </p>
        </section>
      )}
    </StepShell>
  );
}
