import type { Metadata } from "next";
import { PlanView } from "@/components/PlanView";

export const metadata: Metadata = { title: "Plan" };

// PRD F4: the action plan.
export default function PlanPage() {
  return <PlanView />;
}
