import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { routes } from "../../e2e/routes";
import { OG_ALT, PAGES, pageMetadata, siteUrl } from "./site";

// Expected text comes from docs/COPY.md (M-01 to M-11), not from site.ts itself.
const copyRows = readFileSync(path.join(process.cwd(), "docs/COPY.md"), "utf8")
  .split(/\r?\n/)
  .filter((l) => /^\| M-\d\d \| `\//.test(l))
  .map((l) => {
    const [, p, title, description] = l.split(" | ");
    return { path: p.replaceAll("`", ""), title, description };
  });

describe("siteUrl (metadataBase for absolute og:image and og:url)", () => {
  // Owner, 2026-12-27 (v1.0.1): share links point to the domain the owner added.
  it("production uses https://scoreup-sure.vercel.app, whatever Vercel's default domain is", () => {
    expect(siteUrl({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "scoreup-mauve.vercel.app", VERCEL_URL: "x-1.vercel.app" }).href).toBe(
      "https://scoreup-sure.vercel.app/",
    );
  });
  it("a preview uses its branch URL, then the deployment URL", () => {
    expect(siteUrl({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "scoreup-git-a.vercel.app", VERCEL_URL: "x-1.vercel.app" }).host).toBe("scoreup-git-a.vercel.app");
    expect(siteUrl({ VERCEL_ENV: "preview", VERCEL_URL: "x-1.vercel.app" }).host).toBe("x-1.vercel.app");
  });
  it("local builds use localhost:3000 (tags are prerendered at build time, where no port is set)", () => {
    expect(siteUrl({}).href).toBe("http://localhost:3000/");
  });
  it("on Vercel without a system host variable it fails the build instead of baking in localhost", () => {
    // Production has a fixed URL (v1.0.1); a preview still needs Vercel's host variables.
    expect(() => siteUrl({ VERCEL: "1", VERCEL_ENV: "preview" })).toThrow(/System Environment Variables/);
    expect(siteUrl({ VERCEL: "1", VERCEL_ENV: "production" }).href).toBe("https://scoreup-sure.vercel.app/");
  });
});

describe("pageMetadata", () => {
  it("every page's title and description match docs/COPY.md M-01 to M-11", () => {
    expect(copyRows).toHaveLength(11);
    expect([...PAGES].sort((a, b) => a.path.localeCompare(b.path))).toEqual(copyRows.sort((a, b) => a.path.localeCompare(b.path)));
  });

  it("every route the e2e tests visit has metadata, and the reverse", () => {
    expect(routes.map((r) => r.path.split("?")[0]).sort()).toEqual(PAGES.map((p) => p.path).sort());
  });

  it("every page shares the 1200 x 630 image, so the large X card is never empty", () => {
    for (const p of PAGES) {
      expect(pageMetadata(p.path).openGraph?.images, p.path).toEqual([{ url: "/opengraph-image", width: 1200, height: 630, alt: OG_ALT }]);
    }
  });

  it("every page has a unique title and description (PRD F10)", () => {
    const titles = PAGES.map((p) => p.title);
    const descs = PAGES.map((p) => p.description);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descs).size).toBe(descs.length);
  });
  it("COPY.md M-03: /plan", () => {
    const m = pageMetadata("/plan");
    expect(m.title).toEqual({ absolute: "Plan · ScoreUp" });
    expect(m.description).toBe("Up to three steps to raise your score, with card use, due dates and a monthly streak.");
    expect(m.openGraph).toMatchObject({ title: "Plan · ScoreUp", url: "/plan", siteName: "ScoreUp", type: "website" });
    expect(m.twitter).toMatchObject({ card: "summary_large_image", title: "Plan · ScoreUp" });
  });
  it("COPY.md M-01: home keeps the brand title", () => {
    expect(pageMetadata("/").title).toEqual({ absolute: "ScoreUp · Demo for Sure" });
  });
});
