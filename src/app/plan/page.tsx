import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";
import { PlanView } from "@/components/PlanView";

export const metadata: Metadata = pageMetadata("/plan");

// PRD F4: the action plan.
export default function PlanPage() {
  return <PlanView />;
}
