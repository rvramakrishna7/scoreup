import type { Metadata } from "next";
import { ReportView } from "./view";

export const metadata: Metadata = { title: "Check my report" };

// PRD F5 step 1.
export default function ReportPage() {
  return <ReportView />;
}
