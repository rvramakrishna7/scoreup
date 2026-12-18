import type { Metadata } from "next";
import { ReviewSentView } from "./view";

export const metadata: Metadata = { title: "Request received" };

// PRD F3 step 2.
export default function ReviewSentPage() {
  return <ReviewSentView />;
}
