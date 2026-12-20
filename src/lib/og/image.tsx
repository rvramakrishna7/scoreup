import { ImageResponse } from "next/og";
import { brand } from "@/config/brand";
import { OG_HEADING_FONT, ogFonts } from "./fonts";

// PRD F10 and COPY.md C-601: "ScoreUp" large, the tagline, and the demo label. Dark background,
// lime accent, no Sure logo. The heading "ScoreUp" is in Montserrat 900 like the site's
// headings (T-027, D-062); the other lines keep the default font.

export { OG_SIZE } from "@/config/site";
import { OG_SIZE } from "@/config/site";

export function scoreUpOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#100f0f",
          color: "#ffffff",
        }}
      >
        <div style={{ display: "flex", fontFamily: OG_HEADING_FONT, fontSize: 140, fontWeight: 900, letterSpacing: -4 }}>
          {/* "Up" in lime, as in the header logo */}
          <span>{brand.name.slice(0, -2)}</span>
          <span style={{ color: "#e1ff8f" }}>{brand.name.slice(-2)}</span>
        </div>
        <div style={{ display: "flex", fontSize: 56, lineHeight: 1.2, maxWidth: 1000 }}>Your credit score, in home loan rupees</div>
        <div style={{ display: "flex" }}>
          <div
            style={{
              display: "flex",
              fontSize: 30,
              color: "#100f0f",
              background: "#e1ff8f",
              borderRadius: 999,
              padding: "12px 28px",
            }}
          >
            {brand.disclaimer}
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: ogFonts() },
  );
}
