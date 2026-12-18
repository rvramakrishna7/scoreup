import Link from "next/link";
import { formatRupees } from "@/lib/finance/format";
import type { RepriceOffer } from "@/lib/finance/reprice";

// F3 entry: shown only after the score crosses into a better band. "Could", never a promise.
export function Nudge({ offer, years }: { offer: RepriceOffer; years: number }) {
  return (
    <section
      aria-labelledby="nudge-heading"
      className="nudge-in flex flex-col gap-3 rounded-2xl border border-lime/40 bg-surface p-5 sm:p-6"
    >
      <h2 id="nudge-heading" className="text-sm font-bold text-white">
        You moved up a band
      </h2>
      <p className="text-sm text-muted">Sure could help you save</p>
      <p data-testid="nudge-saving" className="font-mono text-4xl font-bold text-lime">
        {formatRupees(offer.saving.totalInterestDiff)}
      </p>
      <p className="text-sm text-muted">
        less interest over {years} years · {formatRupees(offer.saving.emiDiff)} lower EMI every month, if
        your bank reviews your rate
      </p>
      <p className="font-mono text-sm">
        {offer.currentRate}% → {offer.possibleRate}% <span className="text-xs text-muted">illustrative</span>
      </p>
      <Link
        href="/review/details"
        className="mt-1 flex min-h-12 items-center justify-center rounded-full bg-lime px-5 text-sm font-extrabold text-ink hover:brightness-95"
      >
        Let Sure review my rate
      </Link>
    </section>
  );
}
