"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PERSONAS, getPersona } from "@/lib/personas/personas";
import { track, useTrackOnce } from "@/lib/events/track";
import { bandFor } from "@/lib/score/bands";
import { useAppStore, useHydrated } from "@/lib/store/store";

export function PersonaPicker() {
  const router = useRouter();
  const hydrated = useHydrated();
  const personaId = useAppStore((s) => s.personaId);
  const selectPersona = useAppStore((s) => s.selectPersona);
  const last = hydrated && personaId ? getPersona(personaId) : null;
  useTrackOnce("landing_viewed", hydrated);

  return (
    <div className="flex flex-col gap-4">
      {last && (
        <Link
          href="/dashboard"
          className="self-start rounded-full bg-lime px-5 py-3 text-sm font-bold text-ink hover:brightness-95"
        >
          Continue as {last.name}
        </Link>
      )}
      <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">
        {last ? "Or try someone else" : "Pick a borrower to try"}
      </h2>
      <ul className="grid gap-3 md:grid-cols-3">
        {PERSONAS.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              data-testid="persona-card"
              onClick={() => {
                selectPersona(p.id);
                track("persona_selected");
                router.push("/dashboard");
              }}
              className="flex h-full w-full flex-col gap-2 rounded-2xl border border-white/10 bg-surface p-5 text-left transition-colors hover:border-lime/60 focus-visible:border-lime"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-lg font-bold">{p.name}</span>
                <span className="font-mono text-2xl font-bold">{p.score}</span>
              </span>
              <span className="text-xs text-muted">Band {bandFor(p.score).label} · mock profile</span>
              <span className="text-sm text-white/85">{p.situation}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
