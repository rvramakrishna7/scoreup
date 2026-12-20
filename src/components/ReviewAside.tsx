import Link from "next/link";
import { REPO_RATE_SINCE, rates, type Assumptions } from "@/config/assumptions";
import { formatRate, formatRupees } from "@/lib/finance/format";
import { rupeeGap } from "@/lib/finance/gap";
import { repriceOffer } from "@/lib/finance/reprice";
import type { Persona } from "@/lib/personas/personas";
import { bandFor } from "@/lib/score/bands";

const ASSUMPTIONS = "/dashboard#assumptions";

// Laptop-only summary beside the review steps (T-024, D-058, approved mockup "4. Laptop": the
// dashboard stays in view while the step panel is open). Text comes from the mockup and the
// dashboard; every rupee number opens the assumptions that made it (F8). After the request is
// sent (step 2) the saving card shows that Sure is reviewing the rate (S-001, C-527, C-528).
export function ReviewAside({
  persona,
  score,
  assumptions,
  sent = false,
}: {
  persona: Persona;
  score: number;
  assumptions: Assumptions;
  sent?: boolean;
}) {
  const offer = repriceOffer(score, persona.score, assumptions);
  const gap = rupeeGap(score, assumptions);
  const band = bandFor(score);
  const bandRate = rates(assumptions).bandRates[band.id];
  const years = assumptions.tenureYears;
  const link = "font-mono text-white underline-offset-4 hover:underline";
  return (
    <aside aria-labelledby="review-aside-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="review-aside-heading" className="text-2xl font-black tracking-tight">
          {offer ? "Your score just moved up a band." : "What your score is worth"}
        </h2>
        <p data-rupee-block className="text-sm text-muted">
          {persona.name} · Home loan{" "}
          <Link href={ASSUMPTIONS} className={link}>
            {formatRupees(assumptions.loanAmount)}
          </Link>{" "}
          · {years} yrs left · {formatRate(gap.currentRate)} now
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2 rounded-2xl bg-surface p-5">
          <p className="text-sm font-semibold text-muted">Your credit score</p>
          <p className="flex flex-wrap items-baseline gap-2">
            <span data-testid="aside-score" className="font-mono text-5xl font-bold">
              {score}
            </span>
            <span className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-muted">
              {score === persona.score ? "Mock score" : "Simulated"}
            </span>
          </p>
          <p className="text-xs font-bold text-lime">{offer ? `★ New band: ${band.label}` : band.label}</p>
        </div>

        <div data-rupee-block className="flex flex-col gap-1 rounded-2xl bg-surface p-5 text-xs leading-relaxed text-muted">
          <p className="text-sm font-semibold">Assumptions</p>
          <p>
            Loan outstanding{" "}
            <Link href={ASSUMPTIONS} className={link}>
              {formatRupees(assumptions.loanAmount)}
            </Link>
          </p>
          <p>
            Years left <span className="font-mono text-white">{years}</span>
          </p>
          <p>
            Current rate <span className="font-mono text-white">{formatRate(gap.currentRate)}</span>
          </p>
          <p>
            Band {band.label} <span className="font-mono text-white">{formatRate(bandRate)}</span> (repo + assumed spread{" "}
            {formatRate(assumptions.bandSpreads[band.id])})
          </p>
          <p>
            Repo rate <span className="font-mono text-white">{formatRate(assumptions.repoRate)}</span> (RBI, {REPO_RATE_SINCE})
          </p>
          <Link href={ASSUMPTIONS} className="mt-1 self-start text-white underline underline-offset-4">
            Edit assumptions
          </Link>
        </div>
      </div>

      {offer && (
        <div data-rupee-block className="flex flex-col gap-1 rounded-2xl border border-lime/40 bg-surface p-5">
          <p className="text-sm text-muted">{sent ? "Sure is reviewing your rate" : "Sure could help you save"}</p>
          <Link href={ASSUMPTIONS} data-testid="aside-saving" className={`self-start text-3xl font-bold ${link}`}>
            {formatRupees(offer.saving.totalInterestDiff)}
          </Link>
          <p className="text-sm text-muted">
            less interest over {years} years ·{" "}
            <Link href={ASSUMPTIONS} className={`underline ${link}`}>
              {formatRupees(offer.saving.emiDiff)}
            </Link>{" "}
            lower EMI every month, {sent ? "if your bank lowers your rate" : "if your bank reviews your rate"}
          </p>
          <p className="font-mono text-sm text-muted">
            {formatRate(offer.currentRate)} → {formatRate(offer.possibleRate)} · illustrative
          </p>
        </div>
      )}
    </aside>
  );
}
