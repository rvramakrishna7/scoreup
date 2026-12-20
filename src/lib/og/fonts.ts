import { readFileSync } from "node:fs";
import path from "node:path";

// T-027 (D-062): Montserrat 900 for the share image heading, the same family and weight as the
// site's headings (font-black). From @fontsource/montserrat (OFL 1.1, licence in the package),
// latin subset, WOFF: next/og reads TTF, OTF or WOFF, not WOFF2.
// Passing fonts to next/og replaces its default font, so the default (Geist Regular, shipped
// inside next/og) is passed too: the other lines keep the font they had before (D-063, 14a).
// Read synchronously: with Cache Components, an async file read would stop the image from
// being prerendered, and it is built once at build time (a static route).
/** The family name the heading asks for; the same name registers the font below. */
export const OG_HEADING_FONT = "Montserrat";

export const OG_FONT_MAX_BYTES = 500 * 1024; // image bundle limit (owner, 2026-12-19)

const MONTSERRAT = path.join(process.cwd(), "node_modules/@fontsource/montserrat/files/montserrat-latin-900-normal.woff");
// next/og's own default font, at its path inside the pinned Next.js: re-check on a Next upgrade
// (a moved file fails the build and fonts.test.ts loudly).
const GEIST = path.join(process.cwd(), "node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf");

function load(file: string): ArrayBuffer {
  const buf = readFileSync(file);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

export function ogFonts() {
  const fonts = [
    { name: "geist", data: load(GEIST), weight: 400 as const, style: "normal" as const },
    { name: OG_HEADING_FONT, data: load(MONTSERRAT), weight: 900 as const, style: "normal" as const },
  ];
  const total = fonts.reduce((n, f) => n + f.data.byteLength, 0);
  if (total > OG_FONT_MAX_BYTES) throw new Error(`share image fonts are ${total} bytes, over ${OG_FONT_MAX_BYTES}`);
  return fonts;
}
