import Link from "next/link";
import type { ReactNode } from "react";

// Frame for a flow step: back link, "Step n of N", and the 250 ms step transition.
export function StepShell({
  step,
  of,
  backHref,
  children,
}: {
  step: number;
  of: number;
  backHref?: string;
  children: ReactNode;
}) {
  return (
    <div className="step-in mx-auto flex w-full max-w-xl flex-col gap-5 py-6 md:py-10">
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
