"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { NeedPersona } from "@/components/NeedPersona";
import { ReviewAside } from "@/components/ReviewAside";
import { DemoStrip, StepShell } from "@/components/StepShell";
import { ownRateToSpread, validateAssumptions } from "@/config/assumptions";
import { roundRupees } from "@/lib/events/catalog";
import { track } from "@/lib/events/track";
import { formatRate, formatRupees } from "@/lib/finance/format";
import { repriceOffer } from "@/lib/finance/reprice";
import { getPersona } from "@/lib/personas/personas";
import { rateForScore } from "@/lib/score/bands";
import { rates } from "@/config/assumptions";
import { useAppStore, useHydrated } from "@/lib/store/store";

// F3 step 1: confirm or edit the mock loan details. No phone, PAN, name or email fields.
export function ReviewDetailsView() {
  const router = useRouter();
  const hydrated = useHydrated();
  const personaId = useAppStore((s) => s.personaId);
  const score = useAppStore((s) => s.score);
  const assumptions = useAppStore((s) => s.assumptions);
  const setAssumptions = useAppStore((s) => s.setAssumptions);
  const requestReview = useAppStore((s) => s.requestReview);
  const reviewRequested = useAppStore((s) => s.reviewRequested);
  const requestSent = useRef(false); // a double tap sends the events once
  const [editing, setEditing] = useState(false);
  const [edited, setEdited] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  // After Save or Cancel, focus returns to "Edit details".
  useEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  // T-028: the heading is in the server HTML (the LCP); what depends on the saved state
  // renders after hydration, under the same heading element.
  const heading = <h1 className="text-3xl font-black tracking-tight">Confirm your loan details</h1>;
  if (!hydrated || !personaId)
    return (
      <StepShell step={1} of={2} backHref="/dashboard" split>
        {heading}
        {hydrated ? <NeedPersona headingLevel={2} /> : <div className="min-h-svh" aria-busy="true" />}
      </StepShell>
    );

  const persona = getPersona(personaId);
  const rate = rates(assumptions).currentRate ?? rateForScore(persona.score, assumptions);

  return (
    <StepShell step={1} of={2} backHref="/dashboard" aside={<ReviewAside persona={persona} score={score} assumptions={assumptions} />}>
      {heading}
      <p className="text-sm text-muted">Sure&apos;s team would use these to ask your bank to review your rate.</p>

      {editing ? (
        <EditLoan
          initial={{ loanAmount: assumptions.loanAmount, currentRate: rate, tenureYears: assumptions.tenureYears }}
          onSave={(patch) => {
            // The typed rate is stored as a spread over the repo rate (PRD F2 v0.8).
            const own = ownRateToSpread(assumptions, patch.currentRate);
            const r = validateAssumptions({
              ...assumptions,
              loanAmount: patch.loanAmount,
              tenureYears: patch.tenureYears,
              currentSpread: own.ok ? own.spread : assumptions.currentSpread,
            });
            if (!r.ok || !own.ok) {
              const errors: Record<string, string> = r.ok ? {} : { ...r.errors };
              if (!own.ok) errors.currentRate = own.error;
              return errors;
            }
            setAssumptions(r.value);
            setEdited(true);
            setEditing(false);
            return null;
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <dl data-testid="loan-details" className="divide-y divide-white/10 rounded-2xl bg-surface px-5">
          <Row label="Lender" value={persona.loan.lender} />
          <Row label="Outstanding" value={formatRupees(assumptions.loanAmount)} assumption />
          <Row label="Current rate" value={formatRate(rate)} />
          <Row label="Years left" value={String(assumptions.tenureYears)} />
          <Row label="Credit score" value={`${score}${score === persona.score ? "" : " (simulated)"}`} />
        </dl>
      )}
      {!editing && (
        <button
          ref={editButton}
          type="button"
          onClick={() => setEditing(true)}
          className="self-start text-sm text-white underline underline-offset-4"
        >
          Edit details
        </button>
      )}

      <DemoStrip>Demo: nothing is sent to Sure. ScoreUp uses mock details only and never asks for your phone number or PAN.</DemoStrip>

      {editing && <p className="text-xs text-muted">Save or cancel your edits first.</p>}
      <button
        type="button"
        disabled={editing}
        onClick={() => {
          // Back to step 1 after a request, or a double tap, does not count a second request.
          if (!reviewRequested && !requestSent.current) {
            requestSent.current = true;
            // savingRupees is 0 when step 1 was reached without a band cross (D-039).
            const offer = repriceOffer(score, persona.score, assumptions);
            track("loan_details_confirmed", { edited });
            track("sure_review_requested", { savingRupees: roundRupees(offer?.saving.totalInterestDiff ?? 0) });
          }
          requestReview();
          router.push("/review/sent");
        }}
        className="flex min-h-12 items-center justify-center rounded-full bg-lime px-5 text-sm font-extrabold text-ink hover:brightness-95 disabled:opacity-40"
      >
        Request review
      </button>
    </StepShell>
  );
}

function Row({ label, value, assumption = false }: { label: string; value: string; assumption?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-sm text-muted">{label}</dt>
      {/* The loan details are the assumptions themselves (F8), editable on this step. */}
      <dd data-assumption-value={assumption || undefined} className="text-right font-mono text-sm">
        {value}
      </dd>
    </div>
  );
}

type LoanPatch = { loanAmount: string; currentRate: string; tenureYears: string };

function EditLoan({
  initial,
  onSave,
  onCancel,
}: {
  initial: { loanAmount: number; currentRate: number; tenureYears: number };
  onSave: (patch: LoanPatch) => Record<string, string> | null;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<LoanPatch>({
    loanAmount: String(initial.loanAmount),
    currentRate: String(initial.currentRate),
    tenureYears: String(initial.tenureYears),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>("input")?.focus();
  }, []);

  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>("input[aria-invalid=true]")?.focus();
  }, [errors]);

  const fields: { key: keyof LoanPatch; label: string; mode: "numeric" | "decimal" }[] = [
    { key: "loanAmount", label: "Outstanding (₹)", mode: "numeric" },
    { key: "currentRate", label: "Current rate (%)", mode: "decimal" },
    { key: "tenureYears", label: "Years left", mode: "decimal" },
  ];
  return (
    <form
      ref={formRef}
      className="flex flex-col gap-4 rounded-2xl bg-surface p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setErrors(onSave(draft) ?? {});
      }}
    >
      {fields.map((f) => (
        <Field
          key={f.key}
          label={f.label}
          mode={f.mode}
          value={draft[f.key]}
          error={errors[f.key]}
          onChange={(v) => setDraft({ ...draft, [f.key]: v })}
        />
      ))}
      <div className="flex gap-3">
        <button type="submit" className="rounded-full bg-white px-5 py-2 text-sm font-bold text-ink">
          Save
        </button>
        <button type="button" onClick={onCancel} className="rounded-full border border-white/20 px-5 py-2 text-sm font-semibold">
          Cancel
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  mode,
  value,
  error,
  onChange,
}: {
  label: string;
  mode: "numeric" | "decimal";
  value: string;
  error?: string;
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode={mode}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`rounded-lg border bg-bg px-3 py-2 font-mono text-base outline-none focus-visible:ring-2 focus-visible:ring-white ${error ? "border-orange" : "border-white/15"}`}
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-orange">
          {error}
        </p>
      )}
    </div>
  );
}
