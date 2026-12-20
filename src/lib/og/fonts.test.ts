import { describe, expect, it } from "vitest";
import { OG_FONT_MAX_BYTES, ogFonts } from "./fonts";

// T-027 (D-062, D-063): the share image heading uses Montserrat 900 (the site's heading font,
// from @fontsource/montserrat, latin WOFF: next/og reads TTF, OTF or WOFF, not WOFF2). The other
// lines keep next/og's default font (Geist Regular), which must be passed along explicitly.
const signature = (b: ArrayBuffer) => String.fromCharCode(...new Uint8Array(b).slice(0, 4));

describe("ogFonts", () => {
  it("loads next/og's default font and Montserrat 900, within the image bundle limit", () => {
    const fonts = ogFonts();
    expect(fonts.map((f) => [f.name, f.weight, f.style])).toEqual([
      ["geist", 400, "normal"],
      ["Montserrat", 900, "normal"],
    ]);
    expect(signature(fonts[0].data)).toBe("\u0000\u0001\u0000\u0000"); // TrueType
    expect(signature(fonts[1].data)).toBe("wOFF"); // WOFF 1
    const total = fonts.reduce((n, f) => n + f.data.byteLength, 0);
    expect(total).toBeGreaterThan(10_000);
    // 500 KB: the image bundle limit (owner, 2026-12-19).
    expect(total).toBeLessThan(OG_FONT_MAX_BYTES);
    expect(OG_FONT_MAX_BYTES).toBe(500 * 1024);
  });
});
