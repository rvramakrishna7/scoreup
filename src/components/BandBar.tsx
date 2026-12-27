import { BANDS, bandFor } from "@/lib/score/bands";

// Five score bands; the current one fills in 700 ms (no animation with reduced motion).
export function BandBar({ score, crossed = false }: { score: number; crossed?: boolean }) {
  const current = bandFor(score);
  return (
    <div data-testid="band" aria-label={`Score band ${current.label}`} role="img" className="flex flex-col gap-1.5">
      <div className="grid grid-cols-5 gap-1">
        {BANDS.map((b) => (
          <div key={b.id} className="relative h-2 overflow-hidden rounded bg-white/10">
            {b.id === current.id && <div className="band-fill absolute inset-0 bg-lime" />}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-1 font-mono text-[10px] text-muted">
        {BANDS.map((b) => (
          <span key={b.id} className={b.id === current.id ? "font-bold text-white" : undefined}>
            {b.id === "below650" ? "<650" : b.min}
          </span>
        ))}
      </div>
      <span className="text-xs text-white">Band {current.label}</span>
      {crossed && (
        <span data-testid="new-band" className="new-band self-start text-xs font-bold text-lime">
          ★ New band: {current.label}
        </span>
      )}
    </div>
  );
}
