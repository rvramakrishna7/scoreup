import { describe, expect, it } from "vitest";
import { metricRows } from "./metrics";

// PRD section 3 metrics from the same ordered funnel counts as /funnel (aggregate only).
// Realistic shape: each flow's steps with falling user counts, one flow with no events.
const counts = {
  activation: [
    { name: "landing_viewed", users: 40 },
    { name: "persona_selected", users: 30 },
    { name: "calculator_viewed", users: 25 },
  ],
  review: [
    { name: "reprice_nudge_shown", users: 12 },
    { name: "sure_review_started", users: 8 },
    { name: "loan_details_confirmed", users: 6 },
    { name: "sure_review_requested", users: 5 },
  ],
  plan: [
    { name: "plan_viewed", users: 9 },
    { name: "action_completed", users: 3 },
    { name: "score_update_simulated", users: 2 },
  ],
  dispute: [
    { name: "dispute_started", users: 0 },
    { name: "dispute_item_flagged", users: 0 },
    { name: "dispute_issue_confirmed", users: 0 },
    { name: "sure_dispute_help_requested", users: 0 },
  ],
};

describe("metricRows", () => {
  const m = metricRows(counts);

  it("leads with the key conversion: users who reached sure_review_requested (5)", () => {
    expect(m.key).toBe(5);
  });

  it("activation 25 of 40 = 62.5% → 63%; review 5 of 12 = 41.67% → 42%; plan 3 of 9 = 33.3% → 33%", () => {
    expect(m.rows.map((r) => [r.id, r.from, r.to, r.pct])).toEqual([
      ["activation", 40, 25, 63],
      ["review", 12, 5, 42],
      ["plan", 9, 3, 33],
      ["dispute", 0, 0, null], // no one started: no percentage, not 0%
    ]);
  });

  it("uses the PRD section 3 names and definitions as written", () => {
    expect(m.rows.map((r) => r.name)).toEqual(["Activation", "Review conversion", "Action plan engagement", "Dispute conversion"]);
    expect(m.rows[1].definition).toBe("% of users shown the reprice nudge who reach `sure_review_requested`.");
  });

  it("the plan metric says streak length is not counted (it never leaves the browser)", () => {
    expect(m.rows.map((r) => r.note)).toEqual([null, null, "Streak length stays in each browser, so it is not counted here.", null]);
  });

  it("missing flows count as zero", () => {
    expect(metricRows({}).key).toBe(0);
    expect(metricRows({}).rows.every((r) => r.from === 0 && r.pct === null)).toBe(true);
  });
});
