import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";
import { ReviewSentView } from "./view";

export const metadata: Metadata = pageMetadata("/review/sent");

// PRD F3 step 2.
export default function ReviewSentPage() {
  return <ReviewSentView />;
}
