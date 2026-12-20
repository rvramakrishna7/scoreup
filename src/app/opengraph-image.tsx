import { OG_ALT } from "@/config/site";
import { OG_SIZE, scoreUpOgImage } from "@/lib/og/image";

// PRD F10 share image (one design for /, /case-study and /funnel).
export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return scoreUpOgImage();
}
