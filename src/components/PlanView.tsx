"use client";

import { useState } from "react";
import { UTILISATION_TARGET_PCT } from "@/config/assumptions";
import { track, useTrackOnce } from "@/lib/events/track";
import { planActions } from "@/lib/plan/actions";
import { cardMeters } from "@/lib/plan/utilisation";
import { getPersona } from "@/lib/personas/personas";
import { useAppStore, useHydrated } from "@/lib/store/store";
import { repriceOffer } from "@/lib/finance/reprice";
import { alertOffer, streakSummary } from "@/lib/plan/update";
import { nextReportingDate } from "@/lib/score/simulate";
import { shortDate } from "@/lib/plan/dueDates";
import { AlertCard } from "./AlertCard";
import { DueDates } from "./DueDates";
import { NeedPersona } from "./NeedPersona";
import { Nudge } from "./Nudge";
import { SimulateButton } from "./SimulateButton";
import { Streak } from "./Streak";
import { UtilisationMeter } from "./UtilisationMeter";

// PRD F4: up to 3 actions ranked by estimated impact (T-013), card utilisation meters with a
// spend edit (T-013), due dates with .ics (T-014), monthly streak, next update estimate,
// "Simulate next update" and the Sure alert (T-015). After a band cross the F3 nudge shows.

export function PlanView() {
  const hydrated = useHydrated();
  const personaId = useAppStore((s) => s.personaId);
  const cardSpends = useAppStore((s) => s.cardSpends);
  const actionsDone = useAppStore((s) => s.actionsDone);
  const setCardSpend = useAppStore((s) => s.setCardSpend);
  const setActionDone = useAppStore((s) => s.setActionDone);
  const cycle = useAppStore((s) => s.cycle);
  const score = useAppStore((s) => s.score);
  const streakMonths = useAppStore((s) => s.streakMonths);
  const assumptions = useAppStore((s) => s.assumptions);
  const alertEnabled = useAppStore((s) => s.alertEnabled);
  const reviewRequested = useAppStore((s) => s.reviewRequested);
  const simulateUpdate = useAppStore((s) => s.simulateUpdate);
  const enableAlert = useAppStore((s) => s.enableAlert);
  // The band the alert fired into in this page visit's last simulated update (PRD F4).
  const [alertFiredInto, setAlertFiredInto] = useState<string | null>(null);

  useTrackOnce("plan_viewed", hydrated && personaId !== null);

  // T-028 (D-061): the heading is in the server HTML (the LCP); the borrower's name is in the
  // line below it, filled in after hydration. Every return keeps the same root and header,
  // so React keeps the heading element.
  const header = (name: string | null) => (
    <header className="flex max-w-2xl flex-col gap-2">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Your plan</h1>
      <p className="text-sm font-semibold" aria-hidden={name ? undefined : true}>
        {name ? `For ${name} · mock profile` : "\u00a0"}
      </p>
      <p className="text-sm text-muted">
        Up to three steps, the biggest estimated score effect first. Points
        are illustrative estimates from the simulation, not a promise.
      </p>
    </header>
  );
  const shell = "flex flex-col gap-8 py-6 md:py-10";
  if (!hydrated || !personaId)
    return (
      <div className={shell}>
        {header(null)}
        {hydrated ? <NeedPersona headingLevel={2} /> : <div className="min-h-svh" aria-busy="true" />}
      </div>
    );

  const persona = getPersona(personaId);
  const actions = planActions(persona, cardSpends);
  const meters = cardMeters(persona, cardSpends);
  const now = new Date();
  const streak = streakSummary({ personaId, streakMonths, cycle, actionsDone });
  const offer = repriceOffer(score, persona.score, assumptions);
  const alert = alertOffer(score);

  return (
    <div className={shell}>
      {header(persona.name)}

      {/* Laptop (lg): what to do left, card use and due dates right; phone order unchanged. */}
      <div className="flex flex-col gap-8 lg:grid lg:grid-cols-2 lg:items-start">
        <div className="flex min-w-0 flex-col gap-8">
          {offer && (
            <Nudge
              offer={offer}
              years={assumptions.tenureYears}
              reviewRequested={reviewRequested}
              assumptionsHref="/dashboard#assumptions"
              alertFiredInto={alertFiredInto}
            />
          )}

          <section
            aria-labelledby="actions-heading"
            data-mock-data="actions-mock-note"
            className="flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="actions-heading" className="text-lg font-bold">
                This month
              </h2>
              {/* F8 (COPY.md C-702): the card amounts in these steps are mock data. */}
              <span id="actions-mock-note" className="rounded-full border border-white/15 px-2 py-0.5 text-xs text-muted">
                Mock data
              </span>
            </div>
            <ol data-testid="plan-actions" className="stagger flex flex-col gap-3">
              {actions.map((a, i) => {
                const done = actionsDone.includes(a.id);
                return (
                  <li
                    key={a.id}
                    data-testid="plan-action"
                    className="flex flex-col gap-3 rounded-2xl bg-surface p-4 sm:flex-row sm:items-center"
                  >
                    <span
                      className="font-mono text-sm text-muted"
                      aria-hidden="true"
                    >
                      {i + 1}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span data-testid="action-title" className="font-semibold">
                        {a.title}
                      </span>
                      <span className="text-sm text-muted">{a.reason}</span>
                      <span
                        data-testid="action-impact"
                        className="text-xs text-muted"
                      >
                        {a.impact}
                      </span>
                    </div>
                    {a.markable && (
                      <button
                        type="button"
                        onClick={() => {
                          // action_completed goes once per persona, cycle and action in this page
                          // session; after a reload an undo and a new mark can send it again.
                          const key = `${personaId}:${cycle}:${a.id}`;
                          if (!done && !sentActions.has(key)) {
                            sentActions.add(key);
                            track("action_completed", { actionId: a.id });
                          }
                          setActionDone(a.id, !done);
                        }}
                        className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${
                          done ? "border border-white/30" : "bg-lime text-ink"
                        }`}
                      >
                        {done ? "Done. Undo" : "Mark as done"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          <Streak streak={streak} nextUpdate={shortDate(nextReportingDate(now))} />

          <SimulateButton
            onSimulate={() => {
              const { result, alertFired } = simulateUpdate();
              setAlertFiredInto(alertFired?.label ?? null);
              return result;
            }}
          />

          {alert && (
            <AlertCard points={alert.points} threshold={alert.threshold} band={alert.band} enabled={alertEnabled} onEnable={enableAlert} />
          )}

        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="cards-heading" data-mock-data="cards-mock-note" className="flex flex-col gap-3">
            <h2 id="cards-heading" className="text-lg font-bold">
              Card use
            </h2>
            <p id="cards-mock-note" className="text-sm text-muted">
              Mock card data. {UTILISATION_TARGET_PCT}% is common guidance, not a
              rule. Edit a spend if the mock number is off; only credit card spend
              is tracked.
            </p>
            <ul className="stagger grid gap-3 md:grid-cols-2 lg:grid-cols-1">
              {meters.map((c) => (
                <UtilisationMeter
                  key={c.id}
                  card={c}
                  onSave={(amount) => setCardSpend(c.id, amount)}
                />
              ))}
            </ul>
          </section>

          <DueDates persona={persona} now={now} />
        </div>
      </div>
    </div>
  );
}

/** Actions already reported in this page session; the saved actionsDone covers reloads. */
const sentActions = new Set<string>();
