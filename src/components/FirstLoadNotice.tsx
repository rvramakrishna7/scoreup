"use client";

import Link from "next/link";
import { useAppStore, useHydrated } from "@/lib/store/store";

// PRD section 8: a short notice on first load about anonymous usage events.
export function FirstLoadNotice() {
  const hydrated = useHydrated();
  const seen = useAppStore((s) => s.noticeSeen);
  const dismiss = useAppStore((s) => s.dismissNotice);
  if (!hydrated || seen) return null;

  return (
    <section
      aria-label="About usage data"
      className="mb-6 flex flex-col gap-3 rounded-xl border border-dashed border-lime/50 p-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between"
    >
      <p>
        This demo records anonymous usage events (no name, phone or PAN) to show a live funnel.{" "}
        <Link href="/privacy" className="text-white underline underline-offset-4">
          Read the privacy note
        </Link>
        .
      </p>
      <button
        type="button"
        onClick={dismiss}
        className="self-start rounded-full border border-white/20 px-4 py-2 font-semibold text-white hover:border-white/40 sm:self-auto"
      >
        Got it
      </button>
    </section>
  );
}
