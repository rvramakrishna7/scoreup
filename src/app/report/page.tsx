import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";
import { ReportView } from "./view";

export const metadata: Metadata = pageMetadata("/report");

// PRD F5 step 1.
export default function ReportPage() {
  return <ReportView />;
}
