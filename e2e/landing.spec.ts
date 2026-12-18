import { expect, test } from "@playwright/test";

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
    await expect(cards.nth(2)).toContainText("702");
  });

  test("first-load notice links to privacy and stays dismissed", async ({ page }) => {
    await page.goto("/");
    const notice = page.getByRole("region", { name: "About usage data" });
    await expect(notice).toBeVisible();
    await expect(notice.getByRole("link", { name: /privacy/i })).toHaveAttribute("href", "/privacy");
    await notice.getByRole("button", { name: "Got it" }).click();
    await expect(notice).toBeHidden();
    await page.reload();
    await expect(page.getByTestId("persona-card").first()).toBeVisible();
    await expect(page.getByRole("region", { name: "About usage data" })).toBeHidden();
  });

  test("picking a persona saves it and goes to the dashboard", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("persona-card").filter({ hasText: "Ananya" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
    expect(saved).toMatchObject({ version: 1, state: { personaId: "P2", score: 735 } });
  });

  test("a returning visitor can continue as their last persona", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("persona-card").filter({ hasText: "Farhan" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Continue as Farhan" })).toHaveAttribute("href", "/dashboard");
  });

  test("corrupt saved data resets instead of crashing", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, "{broken"), KEY);
    await page.goto("/");
    await expect(page.getByTestId("persona-card")).toHaveCount(3);
    await expect(page.getByRole("link", { name: /Continue as/ })).toHaveCount(0);
  });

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
