import type { Metadata } from "next";
import { ReviewDetailsView } from "./view";

export const metadata: Metadata = { title: "Confirm your loan details" };

// PRD F3 step 1.
export default function ReviewDetailsPage() {
  return <ReviewDetailsView />;
}
