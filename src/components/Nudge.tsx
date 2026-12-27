import Link from "next/link";
import { roundRupees } from "@/lib/events/catalog";
import { TrackOnce, track } from "@/lib/events/track";
import { formatRate, formatRupees } from "@/lib/finance/format";
import type { RepriceOffer } from "@/lib/finance/reprice";

// F3 entry: shown only after the score crosses into a better band. "Could", never a promise.
// Every rupee number opens the assumptions that made it (F8).
export function Nudge({
  offer,
  years,
  reviewRequested,
  onOpenAssumptions,
  assumptionsHref = "#assumptions",
  alertFiredInto = null,
}: {
  offer: RepriceOffer;
  years: number;
  reviewRequested: boolean;
  /** Opens the assumptions sheet on this page; leave out to follow assumptionsHref. */
  onOpenAssumptions?: () => void;
  /** Where rupee links go: "#assumptions" on the dashboard, "/dashboard#assumptions" elsewhere. */
  assumptionsHref?: string;
  /** Band label when the Sure alert the user turned on has fired (PRD F4). */
  alertFiredInto?: string | null;
}) {
  const link = "underline-offset-4 hover:underline";
  return (
    <section
      aria-labelledby="nudge-heading"
      className="nudge-in flex flex-col gap-3 rounded-2xl border border-lime/40 bg-surface p-5 sm:p-6"
    >
      <TrackOnce
        name="reprice_nudge_shown"
        props={{ fromBand: offer.fromBand.id, toBand: offer.toBand.id, savingRupees: roundRupees(offer.saving.totalInterestDiff) }}
      />
      <h2 id="nudge-heading" className="text-sm font-bold text-white">
        You moved up a band
      </h2>
      {alertFiredInto && (
        <p data-testid="nudge-alert" className="text-sm font-semibold text-lime">
          Your Sure alert fired: you crossed into {alertFiredInto}.
        </p>
      )}
      <p className="text-sm text-muted">Sure could help you save</p>
      <a
        href={assumptionsHref}
        onClick={onOpenAssumptions}
        data-testid="nudge-saving"
        data-key-number=""
        className={`self-start font-mono text-4xl font-bold text-lime ${link}`}
      >
        {formatRupees(offer.saving.totalInterestDiff)}
      </a>
      <p className="text-sm text-muted">
        less interest over {years} years ·{" "}
        <a href={assumptionsHref} onClick={onOpenAssumptions} data-testid="nudge-monthly" className={`font-mono text-white underline ${link}`}>
          {formatRupees(offer.saving.emiDiff)}
        </a>{" "}
        lower EMI every month, if your bank reviews your rate
      </p>
      <p className="font-mono text-sm">
        {formatRate(offer.currentRate)} → {formatRate(offer.possibleRate)} <span className="text-xs text-muted">illustrative</span>
      </p>
      {reviewRequested ? (
        <Link
          href="/review/sent"
          className="mt-1 flex min-h-12 items-center justify-center rounded-full border border-white/30 px-5 text-sm font-bold"
        >
          Review requested · see status
        </Link>
      ) : (
        <Link
          href="/review/details"
          onClick={() => track("sure_review_started")}
          className="mt-1 flex min-h-12 items-center justify-center rounded-full bg-lime px-5 text-sm font-extrabold text-ink hover:brightness-95"
        >
          Let Sure review my rate
        </Link>
      )}
      <a href={assumptionsHref} onClick={onOpenAssumptions} className={`self-start text-xs text-muted underline ${link}`}>
        How we calculated this · Edit assumptions
      </a>
    </section>
  );
}
