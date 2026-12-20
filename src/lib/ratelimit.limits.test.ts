import { describe, expect, it } from "vitest";
import { RATE_LIMITS } from "./ratelimit";

// B-007 (owner APPROVED CHANGE 2026-12-20, D-065): each /case-study view makes 4 funnel reads
// (one per flow), so 120 reads a minute ran out at 30 views a minute (measured in T-026).
// The read limit is now 600 a minute: 600 / 4 = 150 case-study views a minute site-wide.
const READS_PER_CASE_STUDY_VIEW = 4;

describe("funnel read limit", () => {
  it("is 600 a minute, room for 150 case-study views a minute", () => {
    expect(RATE_LIMITS.funnelReadsPerMinute).toBe(600);
    expect(RATE_LIMITS.funnelReadsPerMinute / READS_PER_CASE_STUDY_VIEW).toBe(150);
  });
});
