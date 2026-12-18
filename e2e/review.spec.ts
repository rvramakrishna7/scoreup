import { expect, test, type Page } from "@playwright/test";
import { seedPersona } from "./seed";

// PRD F3: nudge → step 1 (confirm mock loan) → step 2 (request received) → switch card.
// Ananya: loan ₹50,00,000, 20 years at 7.9%; simulated score 752 crosses into 750 to 799 (7.4%).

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
    await expect(nudge.getByTestId("nudge-saving")).toHaveText("₹3,68,852");
    await expect(nudge).toContainText("₹1,537");
    await expect(nudge).toContainText("7.9% → 7.4%");
    await expect(nudge).toContainText("illustrative");
    await expect(page.getByTestId("new-band")).toHaveText("★ New band: 750 to 799");
    await noPromiseCopy(page);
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
    await expect(details).toContainText("7.9%");
    await expect(details).toContainText("20");
    await expect(details).toContainText("752");
    await expect(page.getByText(/Demo: mock details only/)).toBeVisible();
    // No phone, PAN, name or email fields exist.
    await expect(page.locator("input[type=tel], input[type=email]")).toHaveCount(0);
    await expect(page.getByLabel(/phone|pan|email|name/i)).toHaveCount(0);
    await noPromiseCopy(page);

    await page.getByRole("button", { name: "Request review" }).click();
    await expect(page).toHaveURL(/\/review\/sent$/);
    await expect(page.getByText("Step 2 of 2")).toBeVisible();
    await expect(page.getByTestId("request-received")).toContainText("Request received");
    await expect(page.getByText("In the real app, Sure's team would contact you", { exact: false })).toBeVisible();
    await expect(page.getByText("Demo: nothing was sent", { exact: false })).toBeVisible();

    const sw = page.getByRole("region", { name: "Bank said no? Sure can help you switch" });
    await expect(sw.getByTestId("switch-saving")).toHaveText("₹4,78,215");
    await expect(sw).toContainText("illustrative");
    await expect(sw).toContainText("before switching fees");
    await expect(sw).toContainText("Switching has fees");
    await expect(sw).toContainText(
      "Sure earns commissions from lending partners, but that does not change its recommendations.",
    );
    await sw.getByRole("button", { name: "Explore a switch with Sure" }).click();
    await expect(sw.getByRole("status")).toContainText("Demo: nothing was sent");
    await noPromiseCopy(page);
  });

  test("step 1 edits update the loan; invalid values show an error", async ({ page }) => {
    await seedPersona(page, "P2", crossed);
    await page.goto("/review/details");
    await page.getByRole("button", { name: "Edit details" }).click();
    await page.getByLabel("Outstanding (₹)").fill("4000000");
    await page.getByLabel("Current rate (%)").fill("25");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Your rate must be 20% or less")).toBeVisible();
    await page.getByLabel("Current rate (%)").fill("8.1");
    await page.getByRole("button", { name: "Save" }).click();
    const details = page.getByTestId("loan-details");
    await expect(details).toContainText("₹40,00,000");
    await expect(details).toContainText("8.1%");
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

  test("step 1 has a way back to the dashboard", async ({ page }) => {
    await seedPersona(page, "P2", crossed);
    await page.goto("/review/details");
    await expect(page.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/dashboard");
  });
});
