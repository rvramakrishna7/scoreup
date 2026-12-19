import { describe, expect, it } from "vitest";
import { PAGES, pageMetadata, siteUrl } from "./site";

describe("siteUrl (metadataBase for absolute og:image and og:url)", () => {
  it("production uses the project's production domain", () => {
    expect(siteUrl({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "scoreup.vercel.app", VERCEL_URL: "x-1.vercel.app" }).href).toBe(
      "https://scoreup.vercel.app/",
    );
  });
  it("a preview uses its branch URL, then the deployment URL", () => {
    expect(siteUrl({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "scoreup-git-a.vercel.app", VERCEL_URL: "x-1.vercel.app" }).host).toBe("scoreup-git-a.vercel.app");
    expect(siteUrl({ VERCEL_ENV: "preview", VERCEL_URL: "x-1.vercel.app" }).host).toBe("x-1.vercel.app");
  });
  it("local: localhost on PORT, else 3000", () => {
    expect(siteUrl({ PORT: "3100" }).href).toBe("http://localhost:3100/");
    expect(siteUrl({}).href).toBe("http://localhost:3000/");
  });
});

describe("pageMetadata", () => {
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
