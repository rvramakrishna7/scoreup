import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";
import { Suspense } from "react";
import { IssueRoute } from "./view";

export const metadata: Metadata = pageMetadata("/report/issue");

// PRD F5 step 2. The item and mark come from the URL, read in the browser inside Suspense.
export default function ReportIssuePage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <IssueRoute />
    </Suspense>
  );
}
