import { expect, test } from "@playwright/test";
import { NAV, gotoHydrated } from "./nav";

const KEY = "scoreup:v1";

// PRD F1 and F8, SPEC section 6.
test.describe("landing", () => {
  test("shows a rupee promise and three persona cards", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("₹");
    const cards = page.getByTestId("persona-card");
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText("Rohit");
    await expect(cards.nth(0)).toContainText("680");
    await expect(cards.nth(1)).toContainText("Ananya");
    await expect(cards.nth(1)).toContainText("735");
    await expect(cards.nth(2)).toContainText("Farhan");
    await expect(cards.nth(2)).toContainText("728");
  });

  test("first-load notice links to privacy and stays dismissed", async ({ page }) => {
    await page.goto("/");
    const notice = page.getByRole("region", { name: "About usage data" });
    await expect(notice).toBeVisible(); // only renders after hydration
    await expect(notice.getByRole("link", { name: /privacy/i })).toHaveAttribute("href", "/privacy");
    await notice.getByRole("button", { name: "Got it" }).click();
    await expect(notice).toBeHidden();
    // Pick a persona so the reloaded page has a hydration-only marker ("Continue as").
    await page.getByTestId("persona-card").filter({ hasText: "Rohit" }).click();
    await expect(page).toHaveURL(/\/dashboard$/, NAV);
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Continue as Rohit" })).toBeVisible();
    await expect(page.getByRole("region", { name: "About usage data" })).toBeHidden();
  });

  test("the home promise states every assumption in its own lines, with no dead-end link (PRD F8 v0.7)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("on a ₹50 lakh home loan");
    const line = page.getByTestId("promise-assumptions");
    await expect(line).toContainText("8.65% vs 8.15%");
    await expect(line).toContainText("repo rate 6.00%");
    await expect(line).toContainText("Assumed spreads, shaped by Sure's blog example. Not bank data.");
    await expect(line).toContainText("20 years");
    await expect(line.getByRole("link")).toHaveCount(0);
  });

  test("picking a persona saves it and navigates to /dashboard (dashboard content: T-004)", async ({ page }) => {
    await gotoHydrated(page, "/");
    await page.getByTestId("persona-card").filter({ hasText: "Ananya" }).click();
    await expect(page).toHaveURL(/\/dashboard$/, NAV);
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
    expect(saved).toMatchObject({ version: 2, state: { personaId: "P2", score: 735 } });
  });

  test("a returning visitor can continue as their last persona", async ({ page }) => {
    await gotoHydrated(page, "/");
    await page.getByTestId("persona-card").filter({ hasText: "Farhan" }).click();
    await expect(page).toHaveURL(/\/dashboard$/, NAV);
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Continue as Farhan" })).toHaveAttribute("href", "/dashboard");
  });

  test("a first visit saves one anon id that survives a reload", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("region", { name: "About usage data" })).toBeVisible();
    const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
    const first = await read();
    expect(first?.state?.anonId).toMatch(/^[0-9a-f-]{36}$/);
    await page.reload();
    await expect(page.getByRole("region", { name: "About usage data" })).toBeVisible();
    expect((await read()).state.anonId).toBe(first.state.anonId);
  });

  for (const [name, seed] of [
    ["corrupt text", "{broken"],
    [
      "an older version",
      JSON.stringify({
        version: 0,
        state: { personaId: "P2", score: 735, noticeSeen: true, anonId: "3f2b8c1e-4d5a-4b6c-8e7f-9a0b1c2d3e4f" },
      }),
    ],
  ] as const) {
    test(`saved data with ${name} resets instead of crashing`, async ({ page }) => {
      await page.addInitScript(([k, v]) => {
        if (!sessionStorage.getItem("seeded")) {
          localStorage.setItem(k, v);
          sessionStorage.setItem("seeded", "1");
        }
      }, [KEY, seed] as const);
      await page.goto("/");
      // The notice only shows after hydration with noticeSeen false: proof the state was reset.
      await expect(page.getByRole("region", { name: "About usage data" })).toBeVisible();
      await expect(page.getByRole("link", { name: /Continue as/ })).toHaveCount(0);
      await expect(page.getByTestId("persona-card")).toHaveCount(3);
      const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
      expect(saved).toMatchObject({ version: 2, state: { personaId: null, noticeSeen: false } });
    });
  }

  test("nav: bottom tab bar on phones, top nav on laptops", async ({ browser, baseURL }) => {
    for (const [width, isMobile] of [
      [375, true],
      [1440, false],
    ] as const) {
      const context = await browser.newContext({ baseURL, viewport: { width, height: 800 }, isMobile });
      try {
        const page = await context.newPage();
        await page.goto("/");
        const nav = page.getByRole("navigation", { name: "Main" });
        await expect(nav.getByRole("link", { name: "Home" })).toBeVisible();
        await expect(nav.getByRole("link", { name: "Plan" })).toBeVisible();
        await expect(nav.getByRole("link", { name: "Report" })).toBeVisible();
        const box = await nav.boundingBox();
        if (isMobile) expect(box!.y + box!.height).toBeGreaterThan(800 - 2);
        else expect(box!.y).toBeLessThan(100);
      } finally {
        await context.close();
      }
    }
  });

  test("footer links to Funnel, Case study and Privacy; privacy page explains storage", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    for (const [name, href] of [
      ["Funnel", "/funnel"],
      ["Case study", "/case-study"],
      ["Privacy", "/privacy"],
    ]) {
      await expect(footer.getByRole("link", { name })).toHaveAttribute("href", href);
    }
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy");
    await expect(page.getByText(/localStorage/)).toBeVisible();
    await expect(page.getByText(/90 days/)).toBeVisible();
    await expect(page.getByTestId("demo-chip")).toBeInViewport();
  });
});
