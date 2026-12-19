import type { Metadata } from "next";
import { Suspense } from "react";
import { HelpRoute } from "./view";

export const metadata: Metadata = { title: "Check my report" };

// PRD F5 step 3. The item and issue come from the URL, read in the browser inside Suspense.
export default function ReportHelpPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <HelpRoute />
    </Suspense>
  );
}
