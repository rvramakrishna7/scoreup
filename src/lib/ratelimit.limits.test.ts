import { describe, expect, it } from "vitest";
import { METRIC_FLOWS } from "@/lib/caseStudy/metrics";
import { RATE_LIMITS } from "./ratelimit";

// B-007 (owner APPROVED CHANGE 2026-12-20, D-065): each /case-study view makes one funnel read
// per metric flow (4, D-049), so 120 reads a minute ran out at 30 views a minute (measured in
// T-026). The read limit is now 600 a minute: 600 / 4 = 150 case-study views a minute site-wide.
describe("funnel read limit", () => {
  it("is 600 a minute, room for at least 150 case-study views a minute", () => {
    expect(RATE_LIMITS.funnelReadsPerMinute).toBe(600);
    expect(METRIC_FLOWS).toHaveLength(4);
    expect(RATE_LIMITS.funnelReadsPerMinute / METRIC_FLOWS.length).toBeGreaterThanOrEqual(150);
  });
});
