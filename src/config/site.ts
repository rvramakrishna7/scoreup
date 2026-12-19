import type { Metadata } from "next";
import { brand } from "./brand";

// PRD F10: one place for each page's title and description (docs/COPY.md M-01 to M-08, plus
// the step pages), and the base URL for absolute share links.

export const PAGES = [
  { path: "/", title: `${brand.name} · ${brand.chip}`, description: brand.description },
  { path: "/dashboard", title: "Dashboard · ScoreUp", description: "Your mock score and what it costs on your home loan, in rupees." },
  { path: "/plan", title: "Plan · ScoreUp", description: "Up to three steps to raise your score, with card use, due dates and a monthly streak." },
  { path: "/report", title: "Check my report · ScoreUp", description: "Find errors in a mock credit report and see what fixing them is worth." },
  { path: "/report/issue", title: "What is wrong? · ScoreUp", description: "Choose what is wrong with a flagged item in the mock credit report." },
  { path: "/report/help", title: "Sure dispute help · ScoreUp", description: "See what fixing a report error is worth, and ask Sure's team to follow it up. Demo only." },
  { path: "/review/details", title: "Sure review · ScoreUp", description: "Check your loan details before a Sure rate review. Demo only." },
  { path: "/review/sent", title: "Request received · ScoreUp", description: "What happens after you ask Sure to review your rate. Demo only." },
  { path: "/funnel", title: "Funnel · ScoreUp", description: "Live, anonymous funnel counts for the ScoreUp demo flows." },
  { path: "/case-study", title: "Case study · ScoreUp", description: "Why ScoreUp turns a credit score into home loan rupees, the decisions behind it, and its live funnel." },
  { path: "/privacy", title: "Privacy · ScoreUp", description: "What the ScoreUp demo stores in your browser and the anonymous events it records." },
] as const;

export type PagePath = (typeof PAGES)[number]["path"];

/** The site's own origin: production domain, the preview's branch URL, or localhost. */
export function siteUrl(env: Record<string, string | undefined>): URL {
  if (env.VERCEL_ENV === "production" && env.VERCEL_PROJECT_PRODUCTION_URL) return new URL(`https://${env.VERCEL_PROJECT_PRODUCTION_URL}`);
  const host = env.VERCEL_BRANCH_URL ?? env.VERCEL_URL;
  if (host) return new URL(`https://${host}`);
  return new URL(`http://localhost:${env.PORT ?? 3000}`);
}

/** Title, description, Open Graph and X tags for one page. The share image comes from the
 *  opengraph-image files. */
export function pageMetadata(path: PagePath): Metadata {
  const { title, description } = PAGES.find((p) => p.path === path)!;
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, url: path, siteName: brand.name, type: "website", locale: "en_IN" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export const OG_ALT = `${brand.name} · ${brand.disclaimer}`;
