"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatRupees } from "@/lib/finance/format";
import { rupeeGap } from "@/lib/finance/gap";
import { getPersona } from "@/lib/personas/personas";
import { useAppStore, useHydrated } from "@/lib/store/store";
import { AssumptionsSheet } from "./AssumptionsSheet";
import { ScoreCard } from "./ScoreCard";

const ASSUMPTIONS_HASH = "#assumptions";

export function DashboardView() {
  const hydrated = useHydrated();
  const personaId = useAppStore((s) => s.personaId);
  const score = useAppStore((s) => s.score);
  const assumptions = useAppStore((s) => s.assumptions);
  const setAssumptions = useAppStore((s) => s.setAssumptions);
  const [sheetOpen, setSheetOpen] = useState(false);

  // "#assumptions" in the address (from a rupee number or the home page) opens the sheet.
  useEffect(() => {
    const sync = () => {
      if (window.location.hash === ASSUMPTIONS_HASH) setSheetOpen(true);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  if (!hydrated) return <div className="min-h-[60vh]" aria-busy="true" />;

  if (!personaId) {
    return (
      <div className="flex flex-col items-start gap-4 py-16">
        <h1 className="text-3xl font-black">No borrower picked yet</h1>
        <p className="text-muted">Pick one of the three mock borrowers to see their score in rupees.</p>
        <Link href="/" className="rounded-full bg-lime px-5 py-3 text-sm font-bold text-ink">
          Pick a borrower
        </Link>
      </div>
    );
  }

  const persona = getPersona(personaId);
  const gap = rupeeGap(score, assumptions);
  const openSheet = () => setSheetOpen(true);
  const years = assumptions.tenureYears;

  return (
    <div className="flex flex-col gap-6 py-6 md:py-10">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-muted">{persona.name}&apos;s home loan · mock profile</p>
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">What your score is worth</h1>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <ScoreCard score={score} label="Mock score" />

        <section aria-labelledby="gap-heading" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 sm:p-6">
          <h2 id="gap-heading" className="text-sm font-semibold text-muted">
            Your rate and the next band
          </h2>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-lg">
            <span>
              Now <span data-testid="current-rate">{gap.currentRate}%</span>
            </span>
            {gap.next && gap.nextRate !== null && (
              <>
                <span aria-hidden="true" className="text-muted">
                  →
                </span>
                <span>
                  At {gap.next.min}+ <span data-testid="next-rate">{gap.nextRate}%</span>
                </span>
              </>
            )}
          </p>

          {gap.saving && gap.saving.totalInterestDiff > 0 ? (
            <div className="flex flex-col gap-1">
              <p className="text-sm text-muted">Interest you could save over {years} years</p>
              <a
                href={ASSUMPTIONS_HASH}
                onClick={openSheet}
                data-testid="gap-total"
                className="self-start font-mono text-4xl font-bold text-lime underline-offset-4 hover:underline"
              >
                {formatRupees(gap.saving.totalInterestDiff)}
              </a>
              <p className="text-sm text-muted">
                EMI lower by{" "}
                <a
                  href={ASSUMPTIONS_HASH}
                  onClick={openSheet}
                  data-testid="gap-monthly"
                  className="font-mono text-white underline underline-offset-4"
                >
                  {formatRupees(gap.saving.emiDiff)}
                </a>{" "}
                a month
              </p>
            </div>
          ) : gap.next ? (
            <p className="text-sm text-muted">At these rates the next band would not lower your rate.</p>
          ) : (
            <p className="text-sm text-muted">Your score already gets the best band rate we assume.</p>
          )}

          <p className="text-xs text-muted">
            Illustrative: standard EMI formula on {formatRupees(assumptions.loanAmount)} with {years} years
            left, at our assumed band rates.{" "}
            <button
              type="button"
              onClick={() => setSheetOpen((o) => !o)}
              aria-expanded={sheetOpen}
              aria-controls="assumptions"
              className="text-white underline underline-offset-4"
            >
              {sheetOpen ? "Hide assumptions" : "See and change assumptions"}
            </button>
          </p>
        </section>
      </div>

      {sheetOpen && (
        <AssumptionsSheet
          key={personaId}
          value={assumptions}
          onChange={setAssumptions}
          onClose={() => {
            setSheetOpen(false);
            if (window.location.hash === ASSUMPTIONS_HASH) history.replaceState(null, "", window.location.pathname);
          }}
        />
      )}
    </div>
  );
}
