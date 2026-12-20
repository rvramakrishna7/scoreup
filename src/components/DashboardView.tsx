"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ASSUMPTION_FIELDS, roundRupees } from "@/lib/events/catalog";
import { TrackOnce, track } from "@/lib/events/track";
import { formatRate, formatRupees } from "@/lib/finance/format";
import type { Assumptions } from "@/config/assumptions";
import { rupeeGap } from "@/lib/finance/gap";
import { repriceOffer } from "@/lib/finance/reprice";
import { measureAssumptionUpdate } from "@/lib/perf";
import { PERSONA_PARAM, personaFromSearch, withoutPersonaParam } from "@/lib/personas/link";
import { replaceAddress, useLocationSearch } from "@/lib/personas/useLocationSearch";
import { getPersona } from "@/lib/personas/personas";
import { crossedBand } from "@/lib/score/bands";
import { useAppStore, useHydrated } from "@/lib/store/store";
import { AssumptionsSheet } from "./AssumptionsSheet";
import { NeedPersona } from "./NeedPersona";
import { Nudge } from "./Nudge";
import { ScoreCard } from "./ScoreCard";

const ASSUMPTIONS_HASH = "#assumptions";
const hashIsAssumptions = () => typeof window !== "undefined" && window.location.hash === ASSUMPTIONS_HASH;

// Event field names stay as in the tracking plan; each names the rate the user moved, now
// edited through its spread (PRD F2 v0.8).
const FIELD_KEY: Record<(typeof ASSUMPTION_FIELDS)[number], keyof Assumptions> = {
  loanAmount: "loanAmount",
  tenureYears: "tenureYears",
  currentRate: "currentSpread",
  repoRate: "repoRate",
  bandRates: "bandSpreads",
  switchRate: "switchSpread",
};

export function DashboardView() {
  const hydrated = useHydrated();
  const personaId = useAppStore((s) => s.personaId);
  const score = useAppStore((s) => s.score);
  const assumptions = useAppStore((s) => s.assumptions);
  const reviewRequested = useAppStore((s) => s.reviewRequested);
  const setAssumptions = useAppStore((s) => s.setAssumptions);
  const selectPersona = useAppStore((s) => s.selectPersona);
  // D-057: a persona card links here with ?persona=P2. Once the saved state has loaded, the
  // persona is saved, persona_selected is sent once and the parameter is removed, so a
  // reload or Back does not pick it again. While a known persona waits in the address, the
  // page shows its loading state; removing the parameter re-renders it (also when the
  // persona was already saved and the store does not change).
  const search = useLocationSearch();
  const linkedPersona = hydrated ? personaFromSearch(search) : null;
  useEffect(() => {
    if (!hydrated) return;
    // Read the address now, not the render's copy: a second run (StrictMode) finds it clean.
    const { pathname, search, hash } = window.location;
    if (!new URLSearchParams(search).has(PERSONA_PARAM)) return; // an unknown id is removed too
    replaceAddress(withoutPersonaParam(pathname, search, hash));
    const id = personaFromSearch(search);
    if (id) {
      selectPersona(id);
      track("persona_selected");
    }
  }, [hydrated, search, selectPersona]);
  // The sheet is open while the address ends in #assumptions, so rupee links, the home
  // page link, reload and Back all agree.
  const [sheetOpen, setSheetOpen] = useState(hashIsAssumptions);
  const toggleRef = useRef<HTMLButtonElement>(null);
  // assumption_changed goes once per field each time the sheet is open (not per keystroke).
  const changedFields = useRef(new Set<string>());

  useEffect(() => {
    const sync = () => setSheetOpen(hashIsAssumptions());
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  // However the sheet opens (button, rupee link, hash, Back/Forward), start a new set.
  useEffect(() => {
    if (sheetOpen) changedFields.current.clear();
  }, [sheetOpen]);

  const openSheet = () => {
    if (hashIsAssumptions()) setSheetOpen(true);
    else window.location.hash = ASSUMPTIONS_HASH;
  };
  const closeSheet = () => {
    if (hashIsAssumptions()) history.replaceState(null, "", window.location.pathname);
    setSheetOpen(false);
    toggleRef.current?.focus();
  };

  // The new rupees are in the DOM: close the edit-to-update measure (B-001).
  useLayoutEffect(() => {
    measureAssumptionUpdate();
  }, [assumptions]);

  // T-025: the page heading is in the server HTML, so it paints with the first frame (the
  // largest text on a phone, so it is the LCP). Only what depends on the saved state waits
  // for hydration. Every return keeps the same root and header, so React keeps the heading.
  const header = (name: string | null) => (
    <header className="flex flex-col gap-1">
      <p className="text-sm text-muted" aria-hidden={name ? undefined : true}>
        {name ? `${name}'s home loan · mock profile` : "\u00a0"}
      </p>
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">What your score is worth</h1>
    </header>
  );
  const shell = "flex flex-col gap-6 py-6 md:py-10";

  if (!hydrated || linkedPersona)
    return (
      <div className={shell}>
        {header(null)}
        <div className="min-h-svh" aria-busy="true" />
      </div>
    );

  if (!personaId)
    return (
      <div className={shell}>
        {header(null)}
        <NeedPersona headingLevel={2} />
      </div>
    );

  const persona = getPersona(personaId);
  const gap = rupeeGap(score, assumptions);
  const offer = repriceOffer(score, persona.score, assumptions);
  const years = assumptions.tenureYears;
  const linkClass = "font-mono text-white underline underline-offset-4";

  return (
    <div className={shell}>
      {header(persona.name)}
      <TrackOnce name="calculator_viewed" props={{ gapRupees: roundRupees(gap.saving?.totalInterestDiff ?? 0) }} />

      {/* Phone: score, then the nudge, then the gap. Laptop: score left, nudge right (SPEC section 6). */}
      <div className="grid gap-4 md:grid-cols-2">
        <ScoreCard score={score} label={score === persona.score ? "Mock score" : "Simulated"} crossed={crossedBand(persona.score, score) !== null} />
        {offer && <Nudge offer={offer} years={years} reviewRequested={reviewRequested} onOpenAssumptions={openSheet} />}

        <section aria-labelledby="gap-heading" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 sm:p-6">
          <h2 id="gap-heading" className="text-sm font-semibold text-muted">
            Your rate and the next band
          </h2>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-lg">
            <span>
              Now <span data-testid="current-rate">{formatRate(gap.currentRate)}</span>
            </span>
            {gap.next && gap.nextRate !== null && (
              <>
                <span aria-hidden="true" className="text-muted">
                  →
                </span>
                <span>
                  At {gap.next.min}+ <span data-testid="next-rate">{gap.nextRate === null ? null : formatRate(gap.nextRate)}</span>
                </span>
              </>
            )}
          </p>
          {gap.aboveBandRate &&
            (offer ? (
              <p data-testid="above-band" className="text-sm text-muted">
                Your loan still pays {formatRate(gap.currentRate)}. The Sure review card shows what a review could change.
              </p>
            ) : (
              <p data-testid="above-band" className="text-sm text-orange">
                Your rate is above the {formatRate(gap.bandRate)} we assume for your band. The difference is not
                your score; it is the saving below that counts only the score.
              </p>
            ))}

          {gap.saving ? (
            <div className="flex flex-col gap-1">
              <p className="text-sm text-muted">
                Interest a {gap.next!.min}+ score could save over {years} years
              </p>
              <a
                href={ASSUMPTIONS_HASH}
                onClick={openSheet}
                data-testid="gap-total"
                data-key-number={offer ? undefined : ""}
                className={`self-start font-mono font-bold underline-offset-4 hover:underline ${offer ? "text-2xl text-white" : "text-4xl text-lime"}`}
              >
                {formatRupees(gap.saving.totalInterestDiff)}
              </a>
              <p className="text-sm text-muted">
                EMI lower by{" "}
                <a href={ASSUMPTIONS_HASH} onClick={openSheet} data-testid="gap-monthly" className={linkClass}>
                  {formatRupees(gap.saving.emiDiff)}
                </a>{" "}
                a month
              </p>
            </div>
          ) : gap.next ? (
            <p className="text-sm text-muted">At these rates the next band would not lower your rate.</p>
          ) : gap.aboveBandRate ? (
            <p className="text-sm text-muted">Your score is in the top band.</p>
          ) : (
            <p className="text-sm text-muted">Your score already gets the best band rate we assume.</p>
          )}

          <p className="text-xs text-muted">
            Illustrative: standard EMI formula on{" "}
            <a href={ASSUMPTIONS_HASH} onClick={openSheet} data-testid="loan-amount" className={linkClass}>
              {formatRupees(assumptions.loanAmount)}
            </a>{" "}
            with {years} years left, at our assumed band rates.{" "}
            <button
              ref={toggleRef}
              type="button"
              onClick={sheetOpen ? closeSheet : openSheet}
              aria-expanded={sheetOpen}
              aria-controls={sheetOpen ? "assumptions" : undefined}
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
          onChange={(next) => {
            for (const f of ASSUMPTION_FIELDS) {
              const k = FIELD_KEY[f];
              if (JSON.stringify(next[k]) !== JSON.stringify(assumptions[k]) && !changedFields.current.has(f)) {
                changedFields.current.add(f);
                track("assumption_changed", { field: f });
              }
            }
            setAssumptions(next);
          }}
          onClose={closeSheet}
        />
      )}
    </div>
  );
}
