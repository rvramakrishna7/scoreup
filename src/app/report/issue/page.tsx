import type { Metadata } from "next";
import { Suspense } from "react";
import { IssueView } from "./view";

export const metadata: Metadata = { title: "What is wrong?" };

// PRD F5 step 2. The item and mark come from the URL, read in the browser inside Suspense.
export default function ReportIssuePage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <IssueView />
    </Suspense>
  );
}
