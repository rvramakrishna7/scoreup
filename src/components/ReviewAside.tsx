import Link from "next/link";
import type { Assumptions } from "@/config/assumptions";
import { formatRate, formatRupees } from "@/lib/finance/format";
import { rupeeGap } from "@/lib/finance/gap";
import { repriceOffer } from "@/lib/finance/reprice";
import type { Persona } from "@/lib/personas/personas";
import { bandFor } from "@/lib/score/bands";

const ASSUMPTIONS = "/dashboard#assumptions";

// Laptop-only summary beside the review steps (T-024, approved mockup "4. Laptop": the
// dashboard stays in view while the step panel is open). Text follows the mockup and the
// dashboard; every rupee number opens the assumptions that made it (F8).
export function ReviewAside({
  persona,
  score,
  assumptions,
}: {
  persona: Persona;
  score: number;
  assumptions: Assumptions;
}) {
  const offer = repriceOffer(score, persona.score, assumptions);
  const gap = rupeeGap(score, assumptions);
  const heading = offer
    ? "Your score just moved up a band."
    : `${persona.name}'s home loan`;
  const years = assumptions.tenureYears;
  const link = "font-mono underline-offset-4 hover:underline";
  return (
    <aside aria-label={heading} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-black tracking-tight">{heading}</h2>
        <p className="text-sm text-muted">
          {persona.name} · Home loan{" "}
          <Link href={ASSUMPTIONS} className={`text-white ${link}`}>
            {formatRupees(assumptions.loanAmount)}
          </Link>{" "}
          · {years} yrs left · {formatRate(gap.currentRate)} now
        </p>
      </div>
      <section
        aria-label="Your credit score"
        className="flex flex-col gap-2 rounded-2xl bg-surface p-5"
      >
        <p className="text-sm font-semibold text-muted">Your credit score</p>
        <p className="flex items-baseline gap-3">
          <span
            data-testid="aside-score"
            className="font-mono text-5xl font-bold"
          >
            {score}
          </span>
          <span className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-muted">
            {score === persona.score ? "Mock score" : "Simulated"}
          </span>
        </p>
        <p className="text-sm text-muted">Band {bandFor(score).label}</p>
      </section>
      {offer && (
        <section
          aria-label="Sure could help you save"
          className="flex flex-col gap-1 rounded-2xl border border-lime/40 bg-surface p-5"
        >
          <p className="text-sm text-muted">Sure could help you save</p>
          <Link
            href={ASSUMPTIONS}
            data-testid="aside-saving"
            className={`self-start text-3xl font-bold text-white ${link}`}
          >
            {formatRupees(offer.saving.totalInterestDiff)}
          </Link>
          <p className="text-sm text-muted">
            less interest over {years} years ·{" "}
            <Link href={ASSUMPTIONS} className={`text-white underline ${link}`}>
              {formatRupees(offer.saving.emiDiff)}
            </Link>{" "}
            lower EMI every month, if your bank reviews your rate
          </p>
          <p className="font-mono text-sm text-muted">
            {formatRate(offer.currentRate)} → {formatRate(offer.possibleRate)} ·
            illustrative
          </p>
        </section>
      )}
    </aside>
  );
}
