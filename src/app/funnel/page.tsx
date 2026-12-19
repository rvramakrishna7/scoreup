import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";
import { FunnelView } from "@/components/FunnelView";

export const metadata: Metadata = pageMetadata("/funnel");

// F7. The page shell is static; counts load in the browser from GET /api/funnel.
export default function FunnelPage() {
  return <FunnelView />;
}
