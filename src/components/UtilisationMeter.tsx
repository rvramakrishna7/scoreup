"use client";

import { useState } from "react";
import { LIMITS, UTILISATION_TARGET_PCT } from "@/config/assumptions";
import { formatLakh, formatRupees } from "@/lib/finance/format";
import { parseSpend, type CardMeter } from "@/lib/plan/utilisation";

// One card: limit, current spend, % used against the 30% common-guidance target, the
// amount to pay to reach it, and an edit for the spend (credit card spend only, PRD F4).

const ERRORS = {
  format: "Enter whole rupees, for example 45000.",
  "too-large": `Enter ${formatLakh(LIMITS.maxCardSpend)} or less.`,
} as const;

export function UtilisationMeter({ card, onSave }: { card: CardMeter; onSave: (amount: number) => void }) {
  const [text, setText] = useState(String(card.spend));
  const [error, setError] = useState<keyof typeof ERRORS | null>(null);
  const [saved, setSaved] = useState(false);
  const inputId = `spend-${card.id}`;
  const errorId = `${inputId}-error`;
  const over = card.payToTarget > 0;
  const status = over ? `Pay ${formatRupees(card.payToTarget)} to reach ${UTILISATION_TARGET_PCT}%` : `At or under ${UTILISATION_TARGET_PCT}%`;

  return (
    <li data-testid="card-meter" className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">{card.name}</h3>
        <span className="font-mono text-xl font-bold">{card.pct}% used</span>
      </div>
      <div
        className="relative h-2 rounded bg-white/10"
        role="meter"
        aria-label={`${card.name} utilisation`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(card.pct, 100)}
        aria-valuetext={`${card.pct}% used, target ${UTILISATION_TARGET_PCT}%`}
      >
        <div className={`h-full rounded ${over ? "bg-orange" : "bg-green"}`} style={{ width: `${Math.min(card.pct, 100)}%` }} />
        {/* Target marker at 30% */}
        <div className="absolute -top-1 h-4 w-0.5 bg-white" style={{ left: `${UTILISATION_TARGET_PCT}%` }} aria-hidden="true" />
      </div>
      <p className="text-sm text-muted">
        {formatRupees(card.spend)} of {formatRupees(card.limit)} limit
      </p>
      <p className="text-sm font-semibold">{status}</p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const amount = parseSpend(text);
          if (typeof amount !== "number") {
            setError(amount.error);
            setSaved(false);
            return;
          }
          setError(null);
          setText(String(amount));
          setSaved(true);
          onSave(amount);
        }}
      >
        <label htmlFor={inputId} className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          <span className="text-muted">Current spend on {card.name}</span>
          <input
            id={inputId}
            inputMode="numeric"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
              setSaved(false);
            }}
            aria-invalid={error !== null}
            aria-describedby={error ? errorId : undefined}
            className="min-h-11 w-full rounded-lg border border-white/20 bg-bg px-3 font-mono"
          />
        </label>
        <button type="submit" className="min-h-11 rounded-full border border-white/30 px-4 text-sm font-semibold">
          Save
        </button>
        {error && (
          <p id={errorId} role="alert" className="w-full text-sm text-orange">
            {ERRORS[error]}
          </p>
        )}
        <p aria-live="polite" className="sr-only">
          {saved ? `Saved. ${card.pct}% used. ${status}.` : ""}
        </p>
      </form>
    </li>
  );
}
