import type { Metadata } from "next";
import { brand } from "./brand";

export const OG_SIZE = { width: 1200, height: 630 };

// PRD F10: one place for each page's title and description (docs/COPY.md M-01 to M-08, plus
// the step pages), and the base URL for absolute share links.

export const PAGES = [
  { path: "/", title: `${brand.name} · ${brand.chip}`, description: brand.description },
  { path: "/dashboard", title: `Dashboard · ${brand.name}`, description: "Your mock score and what it costs on your home loan, in rupees." },
  { path: "/plan", title: `Plan · ${brand.name}`, description: "Up to three steps to raise your score, with card use, due dates and a monthly streak." },
  { path: "/report", title: `Check my report · ${brand.name}`, description: "Find errors in a mock credit report and see what fixing them is worth." },
  { path: "/report/issue", title: `What is wrong? · ${brand.name}`, description: "Choose what is wrong with a flagged item in the mock credit report." },
  { path: "/report/help", title: `Sure dispute help · ${brand.name}`, description: "See what fixing a report error is worth, and ask Sure's team to follow it up. Demo only." },
  { path: "/review/details", title: `Sure review · ${brand.name}`, description: "Check your loan details before a Sure rate review. Demo only." },
  { path: "/review/sent", title: `Request received · ${brand.name}`, description: "What happens after you ask Sure to review your rate. Demo only." },
  { path: "/funnel", title: `Funnel · ${brand.name}`, description: `Live, anonymous funnel counts for the ${brand.name} demo flows.` },
  { path: "/case-study", title: `Case study · ${brand.name}`, description: `Why ${brand.name} turns a credit score into home loan rupees, the decisions behind it, and its live funnel.` },
  { path: "/privacy", title: `Privacy · ${brand.name}`, description: `What the ${brand.name} demo stores in your browser and the anonymous events it records.` },
] as const;

// T-026 (D-063): the case study links the full decision log on the release branch, which is
// what production runs.
export const DECISION_LOG_URL = "https://github.com/rvramakrishna7/scoreup/blob/release/docs/DECISIONS.md";

/** The production domain for share links (owner, 2026-12-27, v1.0.1). */
export const PRODUCTION_URL = "https://scoreup-sure.vercel.app";

export type PagePath = (typeof PAGES)[number]["path"];

/** The site's own origin: production domain, the preview's branch URL, or localhost. */
export function siteUrl(env: Record<string, string | undefined>): URL {
  // Read at build time: meta tags are prerendered, so a run-time PORT would not matter.
  if (env.VERCEL_ENV === "production") return new URL(PRODUCTION_URL);
  const host = env.VERCEL_BRANCH_URL ?? env.VERCEL_URL;
  if (host) return new URL(`https://${host}`);
  if (env.VERCEL) {
    throw new Error("No Vercel host variable: turn on Vercel's System Environment Variables so share links are absolute.");
  }
  return new URL("http://localhost:3000");
}

/** Title, description, Open Graph and X tags for one page. The share image comes from the
 *  opengraph-image files. */
export function pageMetadata(path: PagePath): Metadata {
  const { title, description } = PAGES.find((p) => p.path === path)!;
  return {
    title: { absolute: title },
    description,
    // Every page shares the one generated image (src/app/opengraph-image.tsx), so the large X
    // card is never empty; a page's own openGraph object would otherwise drop the root image.
    openGraph: { title, description, url: path, siteName: brand.name, type: "website", locale: "en_IN", images: [{ url: "/opengraph-image", ...OG_SIZE, alt: OG_ALT }] },
    twitter: { card: "summary_large_image", title, description },
  };
}

export const OG_ALT = `${brand.name} · ${brand.disclaimer}`;
