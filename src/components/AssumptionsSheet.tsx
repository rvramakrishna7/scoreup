"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  BAND_IDS,
  REPO_RATE_SINCE,
  defaultAssumptions,
  rates,
  validateAssumptions,
  type Assumptions,
  type BandId,
} from "@/config/assumptions";
import { formatRate } from "@/lib/finance/format";
import { clearAssumptionEdit, markAssumptionEdit } from "@/lib/perf";
import { BANDS } from "@/lib/score/bands";

const SURE_BLOG =
  "https://www.sure.financial/blog/why-cibil-score-alone-doesnt-decide-your-home-loan-rate";

type Draft = Record<string, string>;

const toDraft = (a: Assumptions): Draft => ({
  loanAmount: String(a.loanAmount),
  tenureYears: String(a.tenureYears),
  currentSpread: a.currentSpread === null ? "" : String(a.currentSpread),
  repoRate: String(a.repoRate),
  switchSpread: String(a.switchSpread),
  ...Object.fromEntries(BAND_IDS.map((id) => [`bandSpreads.${id}`, String(a.bandSpreads[id])])),
});

const fromDraft = (d: Draft) => ({
  loanAmount: d.loanAmount,
  tenureYears: d.tenureYears,
  currentSpread: d.currentSpread,
  repoRate: d.repoRate,
  switchSpread: d.switchSpread,
  bandSpreads: Object.fromEntries(BAND_IDS.map((id) => [id, d[`bandSpreads.${id}`]])),
});

const bandLabel = (id: BandId) => {
  const label = BANDS.find((b) => b.id === id)!.label;
  return `Spread for ${id === "below650" ? "below 650" : label} (%)`;
};

// PRD F2: every assumption can be seen and edited. Every rate is the repo rate plus a spread
// (v0.8): the sheet edits the spreads and shows the rate each one gives. Valid edits apply at once; an invalid
// field shows its error and the last valid result stays.
export function AssumptionsSheet({
  value,
  onChange,
  onClose,
}: {
  value: Assumptions;
  onChange: (a: Assumptions) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(value));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Rates from the last valid assumptions (valid edits apply at once).
  const shown = rates(value);

  // Move focus into the sheet when it opens, so keyboard and screen reader users land here.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const update = (key: string, text: string) => {
    markAssumptionEdit();
    const next = { ...draft, [key]: text };
    setDraft(next);
    const r = validateAssumptions(fromDraft(next));
    if (r.ok) {
      setErrors({});
      onChange(r.value);
    } else {
      clearAssumptionEdit();
      setErrors(r.errors);
    }
  };

  return (
    <section
      id="assumptions"
      aria-labelledby="assumptions-heading"
      className="sheet-in flex scroll-mt-4 flex-col gap-5 rounded-2xl border border-white/10 bg-surface p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="assumptions-heading" ref={headingRef} tabIndex={-1} className="text-lg font-bold outline-none">
          Assumptions
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold hover:border-white/40"
        >
          Done
        </button>
      </div>

      {Object.keys(errors).length > 0 && (
        <p role="status" className="text-sm text-orange">
          Fix the field marked in orange to update the numbers. Until then the last valid result stays.
        </p>
      )}

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Your loan</legend>
        <Field name="loanAmount" label="Loan amount (₹)" draft={draft} errors={errors} onInput={update} inputMode="numeric" />
        <Field name="tenureYears" label="Years left" draft={draft} errors={errors} onInput={update} />
        <Field
          name="repoRate"
          label="Repo rate (%)"
          hint={`RBI policy repo rate, ${formatRate(defaultAssumptions.repoRate)} since ${REPO_RATE_SINCE}. Every rate here moves with it.`}
          draft={draft}
          errors={errors}
          onInput={update}
        />
        <Field
          name="currentSpread"
          label="Your spread (%)"
          hint="Your rate minus the repo rate. Leave empty to use your score band's spread."
          rate={shown.currentRate}
          draft={draft}
          errors={errors}
          onInput={update}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold">Spreads by score band</legend>
        <p className="text-xs text-muted">
          Assumed spreads, shaped by Sure&apos;s blog example. Not bank data. Rate = repo rate + spread, and{" "}
          <a href={SURE_BLOG} target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-4">
            score is only one part of the spread
          </a>
          .
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {[...BAND_IDS].reverse().map((id) => (
            <Field
              key={id}
              name={`bandSpreads.${id}`}
              label={bandLabel(id)}
              rate={shown.bandRates[id]}
              draft={draft}
              errors={errors}
              onInput={update}
            />
          ))}
        </div>
      </fieldset>

      <Field
        name="switchSpread"
        label="Partner lender spread (%)"
        hint="An assumed rate through a Sure partner lender, not a quote. Used when Sure helps you switch."
        rate={shown.switchRate}
        draft={draft}
        errors={errors}
        onInput={update}
      />
    </section>
  );
}

function Field({
  name,
  label,
  hint,
  rate,
  draft,
  errors,
  onInput,
  inputMode = "decimal",
}: {
  name: string;
  label: string;
  hint?: string;
  /** The rate this spread gives (repo + spread); null hides it. */
  rate?: number | null;
  draft: Draft;
  errors: Record<string, string>;
  onInput: (key: string, text: string) => void;
  inputMode?: "decimal" | "numeric";
}) {
  const id = useId();
  const error = errors[name];
  const showRate = rate !== undefined && rate !== null;
  const describedBy =
    [hint && `${id}-hint`, showRate && `${id}-rate`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        value={draft[name] ?? ""}
        onChange={(e) => onInput(name, e.target.value)}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        className={`rounded-lg border bg-bg px-3 py-2 font-mono text-base outline-none focus-visible:border-white focus-visible:ring-2 focus-visible:ring-white ${error ? "border-orange" : "border-white/15"}`}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {showRate && (
        <p id={`${id}-rate`} className="font-mono text-xs text-muted">
          Rate: {formatRate(rate)}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} aria-live="polite" className="text-xs text-orange">
          {error}
        </p>
      )}
    </div>
  );
}
