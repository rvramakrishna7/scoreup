import { readFile } from "node:fs/promises";
import path from "node:path";

// T-027 (D-062): Montserrat 900 for the share image heading, the same family and weight as the
// site's headings (font-black). From @fontsource/montserrat (OFL 1.1, licence in the package),
// latin subset, WOFF: next/og reads TTF, OTF or WOFF, not WOFF2. The image is built once at
// build time (a static route), so the file is read then.
export const OG_FONT_MAX_BYTES = 500 * 1024; // image bundle limit (owner, 2026-12-19)

const FILE = path.join(process.cwd(), "node_modules/@fontsource/montserrat/files/montserrat-latin-900-normal.woff");

export async function ogFonts() {
  const buf = await readFile(FILE);
  if (buf.byteLength > OG_FONT_MAX_BYTES) throw new Error(`share image font is ${buf.byteLength} bytes, over ${OG_FONT_MAX_BYTES}`);
  const data = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  return [{ name: "Montserrat", data, weight: 900 as const, style: "normal" as const }];
}
