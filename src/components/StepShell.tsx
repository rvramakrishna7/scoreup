import Link from "next/link";
import type { ReactNode } from "react";

// Frame for a flow step: back link, "Step n of N", and the 250 ms step transition.
// With an aside, laptops (lg) show two columns as in the approved mockup (1fr / 1.05fr):
// the aside left and the step as a panel right. The aside comes after the step in the DOM,
// so the step's heading is read first; phones show only the step.
export function StepShell({
  step,
  of,
  backHref,
  aside,
  children,
}: {
  step: number;
  of: number;
  backHref?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const panelClass = aside
    ? "lg:col-start-2 lg:row-start-1 lg:mx-0 lg:max-w-none lg:rounded-[22px] lg:border lg:border-white/10 lg:bg-surface lg:p-7"
    : "";
  const panel = (
    <div data-testid="step-panel" className={`step-in mx-auto flex w-full max-w-xl flex-col gap-5 py-6 md:py-10 ${panelClass}`}>
      {backHref && (
        <Link href={backHref} className="self-start text-sm text-muted underline-offset-4 hover:text-white hover:underline">
          ← Back
        </Link>
      )}
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">
          Step {step} of {of}
        </p>
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${of}, 1fr)` }} aria-hidden="true">
          {Array.from({ length: of }, (_, i) => (
            <div key={i} className={`h-1 rounded ${i < step ? "bg-white" : "bg-white/15"}`} />
          ))}
        </div>
      </div>
      {children}
    </div>
  );
  if (!aside) return panel;
  return (
    <div className="lg:grid lg:grid-cols-[1fr_1.05fr] lg:items-start lg:gap-7 lg:py-10">
      {panel}
      <div className="hidden lg:col-start-1 lg:row-start-1 lg:flex lg:flex-col lg:gap-4">{aside}</div>
    </div>
  );
}

/** Orange strip that says plainly what is a demo (PRD F8). */
export function DemoStrip({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-2 rounded-xl border border-orange/40 bg-orange/10 px-3 py-2.5 text-xs leading-relaxed text-[#FFD9A3]">
      <span aria-hidden="true">ⓘ</span>
      <span>{children}</span>
    </p>
  );
}
