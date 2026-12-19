import { expect, test, type Page } from "@playwright/test";
import { PAGES } from "../src/config/site";

// T-019 (PRD F10). Titles and descriptions from docs/COPY.md M-01 to M-08 (+ step pages).

const meta = (page: Page, attr: "name" | "property", key: string) =>
  page.locator(`head meta[${attr}="${key}"]`).getAttribute("content");

for (const p of PAGES) {
  test(`${p.path}: unique title and description, Open Graph and X tags`, async ({ page }) => {
    await page.goto(p.path);
    await expect(page).toHaveTitle(p.title);
    expect(await meta(page, "name", "description")).toBe(p.description);
    expect(await meta(page, "property", "og:title")).toBe(p.title);
    expect(await meta(page, "property", "og:description")).toBe(p.description);
    expect(new URL((await meta(page, "property", "og:url"))!).pathname).toBe(p.path);
    expect(await meta(page, "name", "twitter:card")).toBe("summary_large_image");
    expect(await meta(page, "name", "twitter:image")).toMatch(/^https?:\/\/.+\/opengraph-image/);
    await expect(page.getByRole("contentinfo")).toContainText("Demo for Sure · not an official Sure product");
  });
}

for (const { path } of PAGES) {
  test(`${path}: share image is a 1200 x 630 PNG with alt text`, async ({ page, request }) => {
    await page.goto(path);
    const src = (await meta(page, "property", "og:image"))!;
    expect(src).toMatch(/^https?:\/\//); // absolute, as share validators need
    expect(await meta(page, "property", "og:image:width")).toBe("1200");
    expect(await meta(page, "property", "og:image:height")).toBe("630");
    expect(await meta(page, "property", "og:image:alt")).toBe("ScoreUp · Demo for Sure · not an official Sure product");
    const u = new URL(src);
    const res = await request.get(u.pathname + u.search);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
    const png = await res.body();
    // PNG IHDR: width and height are big-endian 32-bit integers at bytes 16 and 20.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });
}

test("share crawlers get the tags in the raw HTML (no JavaScript)", async ({ request }) => {
  const html = await (await request.get("/case-study", { headers: { "user-agent": "facebookexternalhit/1.1" } })).text();
  const head = html.slice(0, html.indexOf("</head>"));
  for (const tag of ['property="og:title"', 'property="og:description"', 'property="og:image"', 'property="og:url"', 'name="twitter:card"']) {
    expect(head, tag).toContain(tag);
  }
  expect(head).toContain('content="Case study · ScoreUp"');
});
