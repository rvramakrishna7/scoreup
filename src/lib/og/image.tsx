import { ImageResponse } from "next/og";
import { brand } from "@/config/brand";

// PRD F10 and COPY.md C-601: "ScoreUp" large, the tagline, and the demo label. Dark background,
// lime accent, no Sure logo. Default font (no font files), so the bundle stays small.

export const OG_SIZE = { width: 1200, height: 630 };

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
        <div style={{ display: "flex", fontSize: 140, fontWeight: 700, letterSpacing: -4 }}>
          <span>Score</span>
          <span style={{ color: "#e1ff8f" }}>Up</span>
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
    OG_SIZE,
  );
}
