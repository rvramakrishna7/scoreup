import { expect, test } from "@playwright/test";
import { gotoHydrated } from "./nav";
import { seedPersona } from "./seed";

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
    await expect(page).toHaveURL(/\/dashboard$/);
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
    await expect(page).toHaveURL(/\/dashboard$/);
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
    expect(saved).toMatchObject({ version: 2, state: { personaId: "P2", score: 735 } });
  });

  test("a returning visitor can continue as their last persona", async ({ page }) => {
    await gotoHydrated(page, "/");
    await page.getByTestId("persona-card").filter({ hasText: "Farhan" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Continue as Farhan" })).toHaveAttribute("href", "/dashboard");
  });

  // D-057 (owner, 2026-12-20): the cards are links, so a tap before the page hydrates still
  // opens the dashboard; the dashboard reads the persona from the link, saves it and sends
  // persona_selected once.
  test("persona cards are links to the dashboard with the persona", async ({ page }) => {
    await page.goto("/");
    const cards = page.getByTestId("persona-card");
    await expect(cards.nth(0)).toHaveAttribute("href", "/dashboard?persona=P1");
    await expect(cards.nth(1)).toHaveAttribute("href", "/dashboard?persona=P2");
    await expect(cards.nth(2)).toHaveAttribute("href", "/dashboard?persona=P3");
  });

  test("a tap before hydration (JS 3 s late) still opens the dashboard; persona_selected once", async ({ page }) => {
    const sent: string[] = [];
    page.on("request", (req) => {
      if (req.url().endsWith("/api/events") && req.method() === "POST") {
        for (const e of (req.postDataJSON() as { events: { name: string }[] }).events) sent.push(e.name);
      }
    });
    // Only the home page's JS is late (CSS is not, so the page paints), so the tap lands
    // before it hydrates.
    let slow = true;
    await page.route("**/_next/static/chunks/**/*.js", async (r) => {
      if (slow) await new Promise((res) => setTimeout(res, 3000));
      await r.continue();
    });
    await page.goto("/", { waitUntil: "commit" });
    const card = page.getByTestId("persona-card").filter({ hasText: "Ananya" });
    await expect(card).toBeVisible();
    // Still before hydration when the tap lands, and the tap is a real page load (a link).
    expect(await page.evaluate(() => document.documentElement.dataset.hydrated ?? "no")).not.toBe("true");
    const load = page.waitForRequest((r) => r.isNavigationRequest() && r.url().endsWith("/dashboard?persona=P2"));
    await card.click();
    await load;
    slow = false;
    await expect(page).toHaveURL(/\/dashboard$/); // the persona param is removed once saved
    await expect(page.getByTestId("score")).toHaveText("735");
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
    expect(saved).toMatchObject({ state: { personaId: "P2", score: 735 } });
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await expect.poll(() => sent.filter((n) => n === "persona_selected").length).toBe(1);

    // A reload does not pick the persona again. The reloaded page's calculator_viewed is the
    // barrier: once it is sent, a second persona_selected would have been sent with it.
    await page.reload();
    await expect(page.getByTestId("score")).toHaveText("735");
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await expect.poll(() => sent.filter((n) => n === "calculator_viewed").length).toBe(2);
    expect(sent.filter((n) => n === "persona_selected")).toHaveLength(1);
  });

  test("picking the persona that is already saved still opens the dashboard", async ({ page, context }) => {
    await seedPersona(context, "P2", { score: 752 });
    await gotoHydrated(page, "/");
    await page.getByTestId("persona-card").filter({ hasText: "Ananya" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    // The same borrower keeps their progress (stateForPersona), as the card button did before
    // D-057; the store does not change, and the page must still leave its loading state.
    await expect(page.getByTestId("score")).toHaveText("752");
    await expect(page.locator("[aria-busy='true']")).toHaveCount(0);
  });

  test("an unknown persona in the link is ignored", async ({ page }) => {
    await gotoHydrated(page, "/dashboard?persona=P9");
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "No borrower picked yet" })).toBeVisible();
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
