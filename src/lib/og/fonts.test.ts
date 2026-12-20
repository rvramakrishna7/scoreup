import { describe, expect, it } from "vitest";
import { OG_FONT_MAX_BYTES, ogFonts } from "./fonts";

// T-027 (D-062): the share image heading uses Montserrat 900, the site's heading font, from
// @fontsource/montserrat (latin, woff: next/og reads TTF, OTF or WOFF, not WOFF2).
describe("ogFonts", () => {
  it("loads Montserrat 900 only, as WOFF, within the image bundle limit", async () => {
    const fonts = await ogFonts();
    expect(fonts.map((f) => [f.name, f.weight, f.style])).toEqual([["Montserrat", 900, "normal"]]);
    const data = new Uint8Array(fonts[0].data as ArrayBuffer);
    expect(String.fromCharCode(...data.slice(0, 4))).toBe("wOFF"); // WOFF 1 signature
    expect(data.byteLength).toBeGreaterThan(1000);
    // 500 KB: the image bundle limit (owner, 2026-12-19); the whole font is far below it.
    expect(data.byteLength).toBeLessThan(OG_FONT_MAX_BYTES);
    expect(OG_FONT_MAX_BYTES).toBe(500 * 1024);
  });
});
