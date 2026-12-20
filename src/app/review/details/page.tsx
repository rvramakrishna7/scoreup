import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";
import { ReviewDetailsView } from "./view";

export const metadata: Metadata = pageMetadata("/review/details");

// PRD F3 step 1.
export default function ReviewDetailsPage() {
  return <ReviewDetailsView />;
}
