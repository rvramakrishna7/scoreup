import { expect, test, type Page } from "@playwright/test";
import { seedPersona } from "./seed";

// PRD F3: nudge → step 1 (confirm mock loan) → step 2 (request received) → switch card.
// Ananya: loan ₹50,00,000, 20 years at 6.00 + 2.65 = 8.65%; simulated score 752 crosses into
// 750 to 799 (6.00 + 2.15 = 8.15%): EMI 43,867.01 − 42,289.97 = 1,577.04; × 240 = 3,78,489.66.
// Switch through a Sure partner lender at 6.00 + 2.00 = 8.00%: (43,867.01 − 41,822.00) × 240 = 4,90,802.37.

const crossed = { score: 752 };

async function noPromiseCopy(page: Page) {
  const text = (await page.locator("main").innerText()).toLowerCase();
  for (const word of ["guarantee", "you will get", "we will lower", "assured"]) expect(text).not.toContain(word);
}

test.describe("Let Sure review your rate", () => {
  test("nudge shows the new band, possible rate and rupees after a band cross", async ({ page }) => {
    await seedPersona(page, "P2", crossed);
    await page.goto("/dashboard");
    const nudge = page.getByRole("region", { name: "You moved up a band" });
    await expect(nudge).toBeVisible();
    await expect(nudge.getByTestId("nudge-saving")).toHaveText("₹3,78,490");
    await expect(nudge).toContainText("₹1,577");
    await expect(nudge).toContainText("8.65% → 8.15%");
    await expect(nudge).toContainText("illustrative");
    await expect(page.getByTestId("new-band")).toHaveText("★ New band: 750 to 799");
    // The gap card does not contradict the nudge, and only the nudge number is lime.
    await expect(page.getByTestId("above-band")).toHaveText(
      "Your loan still pays 8.65%. The Sure review card shows what a review could change.",
    );
    await expect(page.getByTestId("gap-total")).not.toHaveClass(/text-lime/);
    await noPromiseCopy(page);
  });

  for (const id of ["nudge-saving", "nudge-monthly"]) {
    test(`nudge rupee number ${id} opens the assumptions`, async ({ page }) => {
      await seedPersona(page, "P2", crossed);
      await page.goto("/dashboard");
      await page.getByTestId(id).click();
      await expect(page.getByRole("region", { name: "Assumptions" })).toBeVisible();
    });
  }

  test("after a request the nudge links to its status instead", async ({ page }) => {
    await seedPersona(page, "P2", { ...crossed, reviewRequested: true });
    await page.goto("/dashboard");
    await expect(page.getByRole("link", { name: "Review requested · see status" })).toHaveAttribute("href", "/review/sent");
    await expect(page.getByRole("link", { name: "Let Sure review my rate" })).toHaveCount(0);
  });

  test("no nudge without a band cross; points to the next band show instead", async ({ page }) => {
    await seedPersona(page, "P2");
    await page.goto("/dashboard");
    await expect(page.getByTestId("score")).toBeVisible();
    await expect(page.getByRole("region", { name: "You moved up a band" })).toHaveCount(0);
    await expect(page.getByTestId("new-band")).toHaveCount(0);
    await expect(page.getByTestId("points-to-next")).toHaveText("15 points to 750");
  });

  test("nudge → details → sent → switch in 2 steps, nothing personal asked", async ({ page }) => {
    await seedPersona(page, "P2", crossed);
    await page.goto("/dashboard");
    await page.getByRole("link", { name: "Let Sure review my rate" }).click();

    await expect(page).toHaveURL(/\/review\/details$/);
    await expect(page.getByText("Step 1 of 2")).toBeVisible();
    const details = page.getByTestId("loan-details");
    await expect(details).toContainText("Sample Housing Finance (mock)");
    await expect(details).toContainText("₹50,00,000");
    await expect(details).toContainText("8.65%");
    await expect(details.locator("div", { hasText: "Years left" }).locator("dd")).toHaveText("20");
    await expect(details.locator("div", { hasText: "Credit score" }).locator("dd")).toHaveText("752 (simulated)");
    await expect(
      page.getByText("Demo: nothing is sent to Sure. ScoreUp uses mock details only and never asks for your phone number or PAN.", { exact: true }),
    ).toBeVisible();
    // No phone, PAN, name or email fields exist.
    // In edit mode too: only the three loan fields exist.
    await page.getByRole("button", { name: "Edit details" }).click();
    await expect(page.locator("input[type=tel], input[type=email]")).toHaveCount(0);
    await expect(page.getByLabel(/phone|pan|email|name/i)).toHaveCount(0);
    const labels = await page.locator("form label").allInnerTexts();
    expect(labels).toEqual(["Outstanding (₹)", "Current rate (%)", "Years left"]);
    await page.getByRole("button", { name: "Cancel" }).click();
    await noPromiseCopy(page);

    await page.getByRole("button", { name: "Request review" }).click();
    await expect(page).toHaveURL(/\/review\/sent$/);
    await expect(page.getByText("Step 2 of 2")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Request received");
    await expect(page.getByTestId("request-note")).toHaveText("In the real app, Sure's team would contact you.");
    await expect(page.getByText("Demo: nothing was sent to Sure. No one will contact you.", { exact: true })).toBeVisible();

    const sw = page.getByRole("region", { name: "If your bank says no, Sure can help you switch" });
    await expect(sw.getByTestId("switch-saving")).toHaveText("₹4,90,802");
    await expect(sw).toContainText("possible saving at 8.00%");
    await expect(sw.getByTestId("switch-spread")).toHaveText(
      "An assumed rate through a Sure partner lender, not a quote: your spread 2.65% → partner 2.00%.",
    );
    await expect(sw).toContainText("illustrative");
    await expect(sw).toContainText("before switching fees");
    await expect(sw).toContainText("Switching has fees");
    await expect(sw).toContainText(
      "Sure earns commissions from lending partners, but that does not change its recommendations.",
    );
    await expect(sw.getByTestId("switch-saving")).toHaveAttribute("href", "/dashboard#assumptions");
    await sw.getByRole("button", { name: "Explore a switch with Sure" }).click();
    await expect(sw.getByRole("status")).toHaveText("Noted. In the real app, Sure's team would compare lenders with you. Demo: nothing was sent to Sure.");
    await expect(sw.getByRole("status")).toBeFocused();
    await noPromiseCopy(page);
  });

  test("step 1 edits update the loan; invalid values show an error", async ({ page }) => {
    await seedPersona(page, "P2", crossed);
    await page.goto("/review/details");
    await page.getByRole("button", { name: "Edit details" }).click();
    await expect(page.getByLabel("Outstanding (₹)")).toBeFocused();
    await expect(page.getByText("Save or cancel your edits first.")).toBeVisible();
    await page.getByLabel("Outstanding (₹)").fill("4000000");
    await page.getByLabel("Current rate (%)").fill("25");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Current rate must be 16.00% or less")).toBeVisible(); // 6.00 repo + 10.00 spread limit
    await expect(page.getByLabel("Current rate (%)")).toBeFocused();
    await page.getByLabel("Current rate (%)").fill("8.1");
    await page.getByRole("button", { name: "Save" }).click();
    const details = page.getByTestId("loan-details");
    await expect(details).toContainText("₹40,00,000");
    await expect(details).toContainText("8.10%"); // stored as spread 8.10 − 6.00 = 2.10
    await expect(page.getByRole("button", { name: "Edit details" })).toBeFocused();
  });

  test("the request is remembered; /review/sent without a request says so", async ({ page }) => {
    await seedPersona(page, "P2", crossed);
    await page.goto("/review/sent");
    await expect(page.getByRole("link", { name: "Confirm your loan details" })).toHaveAttribute("href", "/review/details");
    await page.goto("/review/details");
    await page.getByRole("button", { name: "Request review" }).click();
    await expect(page.getByTestId("request-received")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("request-received")).toBeVisible();
  });

  test("band-cross moment: animates without reduced motion, final state at once with it", async ({ browser, baseURL }) => {
    for (const reducedMotion of ["no-preference", "reduce"] as const) {
      const context = await browser.newContext({ baseURL, reducedMotion });
      try {
        await seedPersona(context, "P2", crossed);
        const page = await context.newPage();
        await page.goto("/dashboard");
        await expect(page.getByRole("region", { name: "You moved up a band" })).toBeAttached();
        const names = await page.evaluate(() =>
          document.getAnimations().map((a) => (a as CSSAnimation).animationName),
        );
        if (reducedMotion === "reduce") expect(names).toEqual([]);
        else expect(names).toEqual(expect.arrayContaining(["band-fill", "pop", "nudge-highlight"]));
      } finally {
        await context.close();
      }
    }
  });

  test("no switch card when the switch rate is not lower", async ({ page }) => {
    await seedPersona(page, "P2", { ...crossed, reviewRequested: true });
    await page.addInitScript(() => {
      const raw = JSON.parse(localStorage.getItem("scoreup:v1")!);
      raw.state.assumptions.switchSpread = 2.65; // 8.65%, same as the loan
      localStorage.setItem("scoreup:v1", JSON.stringify(raw));
    });
    await page.goto("/review/sent");
    await expect(page.getByTestId("request-received")).toBeVisible();
    await expect(page.getByRole("region", { name: "If your bank says no, Sure can help you switch" })).toHaveCount(0);
  });

  test("step 1 has a way back to the dashboard", async ({ page }) => {
    await seedPersona(page, "P2", crossed);
    await page.goto("/review/details");
    await expect(page.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/dashboard");
  });

  // S-001 (owner, 2026-12-20): review pages are not part of any nav item, so none is highlighted;
  // the dashboard still belongs to Home.
  test("the main nav highlights nothing on review pages, and Home on the dashboard", async ({ page }) => {
    await seedPersona(page, "P2", { ...crossed, reviewRequested: true });
    const nav = page.getByRole("navigation", { name: "Main" });
    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/review/details", "/review/sent"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(nav.getByRole("link")).toHaveCount(3);
        await expect(nav.locator("[aria-current]")).toHaveCount(0);
        await expect(nav.locator("a.text-lime")).toHaveCount(0);
      }
    }
    await page.goto("/dashboard");
    await expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "true");
  });
});
