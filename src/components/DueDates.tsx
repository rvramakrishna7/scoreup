"use client";

import { buildIcs, icsFileName } from "@/lib/ics";
import { daysLeftText, dueItems, shortDate } from "@/lib/plan/dueDates";
import type { Persona } from "@/lib/personas/personas";

// PRD F4, T-014: next due date and days left for each card and the EMI, with a calendar
// file (.ics) per item. The file is made in the browser; nothing is sent (COPY.md C-106).

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  // Safari can start the download after a quick revoke, so wait a minute (as FileSaver.js does).
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function DueDates({ persona, now }: { persona: Persona; now: Date }) {
  const items = dueItems(persona, now);
  return (
    <section aria-labelledby="due-heading" className="flex flex-col gap-3">
      <h2 id="due-heading" className="text-lg font-bold">
        Due dates
      </h2>
      <p className="text-sm text-muted">
        Mock due dates. Downloads a reminder file (.ics) for your calendar. It stays on your device; ScoreUp sends no
        reminders.
      </p>
      <ul className="flex flex-col gap-3">
        {items.map((d) => (
          <li key={d.id} data-testid="due-item" className="flex flex-col gap-3 rounded-2xl bg-surface p-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-semibold">
                {d.name} · due {shortDate(d.date)}
              </span>
              <span className="font-mono text-sm text-muted">{daysLeftText(d.daysLeft)}</span>
            </div>
            <button
              type="button"
              onClick={() =>
                download(
                  icsFileName(d.name, d.date),
                  buildIcs(
                    {
                      uid: `${d.id}-${d.date}`,
                      date: d.date,
                      title: `Pay ${d.name} (ScoreUp reminder)`,
                      note: "Mock due date from the ScoreUp demo. Paying by this date keeps your streak going.",
                    },
                    new Date(),
                  ),
                )
              }
              className="min-h-11 shrink-0 rounded-full border border-white/30 px-4 text-sm font-semibold"
            >
              Add to calendar
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
