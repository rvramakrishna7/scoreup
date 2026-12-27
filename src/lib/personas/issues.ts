import { DISPUTE_ISSUES } from "@/lib/events/catalog";

// F5 issue types (COPY.md C-314), shared by steps 2 and 3.

export type Issue = (typeof DISPUTE_ISSUES)[number];

export const ISSUE_LABELS: Record<Issue, string> = {
  "not-mine": "It is not mine",
  "wrong-status": "The status is wrong (for example, closed shown as open)",
  "wrong-amount": "The amount is wrong",
  duplicate: "It appears twice",
};

export const isIssue = (x: string | null): x is Issue => (DISPUTE_ISSUES as readonly string[]).includes(x ?? "");
