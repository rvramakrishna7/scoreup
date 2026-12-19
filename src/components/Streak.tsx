import type { StreakSummary } from "@/lib/plan/update";

// PRD F4, T-015: monthly on-time streak and the estimated next bureau update.
// Neutral wording after a late month: no shaming, no countdowns.

export function Streak({ streak, nextUpdate }: { streak: StreakSummary; nextUpdate: string }) {
  const { months, milestone, lateMonthsAgo, markedThisMonth } = streak;
  return (
    <section aria-labelledby="streak-heading" className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
      <h2 id="streak-heading" className="sr-only">
        Streak and next update
      </h2>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div data-testid="streak" className="flex flex-col gap-1">
          <p>
            <span className="font-mono text-2xl font-bold">{months}</span>{" "}
            <span className="font-bold">{months === 1 ? "month" : "months"}</span>
          </p>
          <p className="text-xs text-muted">on-time payments in a row</p>
          {milestone !== null ? (
            <>
              <div
                className="mt-1 h-2 w-48 max-w-full overflow-hidden rounded bg-white/10"
                role="progressbar"
                aria-label="Streak"
                aria-valuemin={0}
                aria-valuemax={milestone}
                aria-valuenow={months}
                aria-valuetext={`${months} of ${milestone} months`}
              >
                <div className="h-full rounded bg-green" style={{ width: `${(months / milestone) * 100}%` }} />
              </div>
              <p className="text-xs text-muted">
                {months} of {milestone} months to the next milestone
              </p>
            </>
          ) : (
            <p className="text-xs text-muted">Past 24 months. Keep going.</p>
          )}
          {lateMonthsAgo !== null && (
            <p className="text-sm text-muted">
              Your streak restarted after a late payment {lateMonthsAgo} months ago. Every on-time month from now counts.
            </p>
          )}
          <p className="text-sm">
            {markedThisMonth
              ? "This month is marked as paid on time."
              : "Mark \u201cPay this month's dues on time\u201d as done to add this month."}
          </p>
        </div>
        <div data-testid="next-update" className="flex flex-col gap-1 sm:items-end sm:text-right">
          <p className="text-xs text-muted">Next score update</p>
          <p className="font-mono text-sm font-semibold">~{nextUpdate} · estimate</p>
          <p className="max-w-64 text-xs text-muted">
            Lenders report to the credit bureaus every fortnight, so a change can show about two weeks later.
          </p>
        </div>
      </div>
    </section>
  );
}
