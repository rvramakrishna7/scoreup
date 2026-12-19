import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";
import { DashboardView } from "@/components/DashboardView";

export const metadata: Metadata = pageMetadata("/dashboard");

// PRD F1 (within 1 step of picking a persona) and F2 (score to rupees).
export default function DashboardPage() {
  return <DashboardView />;
}
