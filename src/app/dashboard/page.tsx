import type { Metadata } from "next";
import { DashboardView } from "@/components/DashboardView";

export const metadata: Metadata = { title: "Dashboard" };

// PRD F1 (within 1 step of picking a persona) and F2 (score to rupees).
export default function DashboardPage() {
  return <DashboardView />;
}
