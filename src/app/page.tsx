import { FirstLoadNotice } from "@/components/FirstLoadNotice";
import { PersonaPicker } from "@/components/PersonaPicker";
import { defaultAssumptions as a, rates } from "@/config/assumptions";
import { formatLakh, formatRate } from "@/lib/finance/format";
import { saving } from "@/lib/finance/savings";

// The promise uses the default assumptions: moving from the 700-749 band rate to the
// 750-799 band rate on the default loan. Rate = repo + assumed spread (PRD F2 v0.8).
const r = rates(a).bandRates;
const promise = saving(a.loanAmount, r["700-749"], r["750-799"], a.tenureYears * 12);

export default function Home() {
  return (
    <div className="flex flex-col gap-10 py-8 md:py-14">
      {/* PRD F8 (v0.7): every assumption behind the promise is written here, so no link. */}
      <section data-assumptions-inline="promise-assumptions" className="flex flex-col gap-4">
        <h1 className="max-w-3xl text-4xl leading-tight font-black tracking-tight sm:text-5xl">
          Crossing 750 could save you{" "}
          <span data-key-number className="text-lime">{formatLakh(promise.totalInterestDiff)}</span> in interest on a{" "}
          {formatLakh(a.loanAmount)} home loan.
        </h1>
        <p id="promise-assumptions" data-testid="promise-assumptions" className="text-xs text-muted">
          Illustrative: {formatRate(r["700-749"])} vs {formatRate(r["750-799"])} a year: the repo rate{" "}
          {formatRate(a.repoRate)} plus our assumed spreads for 700 to 749 ({formatRate(a.bandSpreads["700-749"])}) and
          750 to 799 ({formatRate(a.bandSpreads["750-799"])}), {a.tenureYears} years left. Assumed spreads, shaped by
          Sure&apos;s blog example. Not bank data.
        </p>
        <p className="rise-in max-w-2xl text-base text-muted">
          See what your credit score is worth in rupees, the 2 or 3 actions that move it, and
          when to let Sure review your rate. Mock data only; nothing is sent to Sure.
        </p>
      </section>
      <div>
        <FirstLoadNotice />
        <PersonaPicker />
      </div>
    </div>
  );
}
