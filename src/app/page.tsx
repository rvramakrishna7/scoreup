import Link from "next/link";
import { FirstLoadNotice } from "@/components/FirstLoadNotice";
import { PersonaPicker } from "@/components/PersonaPicker";
import { defaultAssumptions as a } from "@/config/assumptions";
import { formatLakh } from "@/lib/finance/format";
import { saving } from "@/lib/finance/savings";

// The promise uses the default assumptions: moving from the 700-749 band rate to the
// 750-799 band rate on the default loan. Illustrative, like every rate here.
const promise = saving(a.loanAmount, a.bandRates["700-749"], a.bandRates["750-799"], a.tenureYears * 12);

export default function Home() {
  return (
    <div className="flex flex-col gap-10 py-8 md:py-14">
      <section className="rise-in flex flex-col gap-4">
        <h1 className="max-w-3xl text-4xl leading-tight font-black tracking-tight sm:text-5xl">
          Crossing 750 could save you{" "}
          <span className="text-lime">{formatLakh(promise.totalInterestDiff)}</span> in interest on a{" "}
          {formatLakh(a.loanAmount)} home loan.
        </h1>
        <p data-testid="promise-assumptions" className="text-xs text-muted">
          Illustrative: {a.bandRates["700-749"]}% vs {a.bandRates["750-799"]}% a year (our assumed
          rates for 700 to 749 and 750 to 799), {a.tenureYears} years left.{" "}
          <Link href="/dashboard#assumptions" className="text-white underline underline-offset-4">
            See and change the assumptions
          </Link>
        </p>
        <p className="max-w-2xl text-base text-muted">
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
