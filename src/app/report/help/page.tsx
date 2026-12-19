import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";
import { Suspense } from "react";
import { HelpRoute } from "./view";

export const metadata: Metadata = pageMetadata("/report/help");

// PRD F5 step 3. The item and issue come from the URL, read in the browser inside Suspense.
export default function ReportHelpPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <HelpRoute />
    </Suspense>
  );
}
