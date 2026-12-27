import { expect, test } from "@playwright/test";
import { gotoHydrated } from "./nav";
import { seedPersona } from "./seed";

// PRD F1 (dashboard within 1 step) and F2 (score to rupees, assumptions), F8 (labels, links).
// Ananya: ₹50,00,000, 20 years, score 735. Repo 6.00% + spreads (PRD F2 v0.8):
// 700-749 → 6.00 + 2.65 = 8.65%, next band 750-799 → 6.00 + 2.15 = 8.15%.
// EMI 43,867.01 − 42,289.97 = 1,577.04 a month; × 240 = 3,78,489.66.
// Spread for 750 to 799 edited to 1.25 → 7.25%: EMI 43,867.01 − 39,518.80 = 4,348.21; × 240 = 10,43,571.38.
// Same edit on ₹25,00,000: 21,933.51 − 19,759.40 = 2,174.11; × 240 = 5,21,785.69.
// Repo edited to 6.50: 9.15% → 8.65%.

test.describe("dashboard", () => {
  test("picking a persona on the landing shows their score, band and rupee gap", async ({ page }) => {
    await gotoHydrated(page, "/");
    await page.getByTestId("persona-card").filter({ hasText: "Rohit" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId("score")).toHaveText("680");
    await expect(page.getByTestId("band")).toContainText("650 to 699");
    await expect(page.getByTestId("gap-total")).toBeVisible();
  });

  test("Ananya: rates, rupee gap and points to the next band", async ({ page }) => {
    await seedPersona(page, "P2");
    await page.goto("/dashboard");
    await expect(page.getByTestId("score")).toHaveText("735");
    await expect(page.getByTestId("score")).toHaveAttribute("data-count-to", "735");
    await expect(page.getByTestId("score-label")).toHaveText("Mock score");
    await expect(page.getByTestId("band")).toContainText("700 to 749");
    await expect(page.getByTestId("points-to-next")).toHaveText("15 points to 750");
    await expect(page.getByTestId("current-rate")).toHaveText("8.65%");
    await expect(page.getByTestId("next-rate")).toHaveText("8.15%");
    await expect(page.getByTestId("gap-total")).toHaveText("₹3,78,490");
    await expect(page.getByTestId("gap-monthly")).toHaveText("₹1,577");
    await expect(page.getByText("Illustrative", { exact: false }).first()).toBeVisible();
  });

  for (const id of ["gap-total", "gap-monthly", "loan-amount"]) {
    test(`rupee number ${id} opens the assumptions that made it`, async ({ page }) => {
      await seedPersona(page, "P2");
      await page.goto("/dashboard");
      const sheet = page.getByRole("region", { name: "Assumptions" });
      await expect(page.getByTestId("score")).toBeVisible();
      await expect(sheet).toBeHidden();
      await page.getByTestId(id).click();
      await expect(sheet).toBeVisible();
      await expect(sheet.getByLabel("Loan amount (₹)")).toHaveValue("5000000");
      await expect(sheet.getByText("Assumed spreads, shaped by Sure's blog example. Not bank data.")).toBeVisible();
      await expect(sheet.getByRole("link", { name: /score is only one part/i })).toHaveAttribute(
        "href",
        "https://www.sure.financial/blog/why-cibil-score-alone-doesnt-decide-your-home-loan-rate",
      );
    });
  }

  test("keyboard: opening moves focus into the sheet, Done returns it; Back closes the sheet", async ({ page }) => {
    await seedPersona(page, "P2");
    await page.goto("/dashboard");
    const toggle = page.getByRole("button", { name: "See and change assumptions" });
    await toggle.focus();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("region", { name: "Assumptions" });
    await expect(sheet.getByRole("heading", { name: "Assumptions" })).toBeFocused();
    await sheet.getByRole("button", { name: "Done" }).press("Enter");
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("button", { name: "See and change assumptions" })).toBeFocused();
    expect(new URL(page.url()).hash).toBe("");

    await page.getByTestId("gap-total").click();
    await expect(sheet).toBeVisible();
    await page.goBack();
    await expect(sheet).toBeHidden();
  });

  test("the rupees update within 100 ms of an edit", async ({ page }) => {
    // B-001: the page measures the update itself (src/lib/perf.ts), from the edit handler
    // to the commit of the new rupees, so automation and scheduling outside the update
    // are not counted.
    await seedPersona(page, "P2");
    await gotoHydrated(page, "/dashboard#assumptions");
    const input = page.getByRole("region", { name: "Assumptions" }).getByLabel("Spread for 750 to 799 (%)");
    await expect(input).toBeVisible();
    await input.fill("1.25");
    // Expected rupees: see the calculation at the top of this file.
    await expect(page.getByTestId("gap-total")).toHaveText("₹10,43,571");
    const measures = await page.evaluate(() =>
      performance.getEntriesByName("assumption-update", "measure").map((m) => m.duration),
    );
    // One measure is kept (the latest edit), so a slow earlier commit cannot hide.
    expect(measures).toHaveLength(1);
    const ms = measures[0];
    console.log(`update took ${ms.toFixed(1)} ms (in page)`);
    expect(ms).toBeLessThan(100);
  });

  test("editing an assumption updates the rupees without a reload", async ({ page }) => {
    await seedPersona(page, "P2");
    await page.goto("/dashboard#assumptions");
    const sheet = page.getByRole("region", { name: "Assumptions" });
    await expect(sheet).toBeVisible();
    await page.evaluate(() => ((window as unknown as { marker: number }).marker = 1));

    await sheet.getByLabel("Spread for 750 to 799 (%)").fill("1.25");
    await expect(page.getByTestId("next-rate")).toHaveText("7.25%");
    await expect(page.getByTestId("gap-total")).toHaveText("₹10,43,571");

    await sheet.getByLabel("Loan amount (₹)").fill("2500000");
    await expect(page.getByTestId("gap-total")).toHaveText("₹5,21,786");
    expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1);
  });

  test("an invalid value shows an error and keeps the old result", async ({ page }) => {
    await seedPersona(page, "P2");
    await page.goto("/dashboard#assumptions");
    const sheet = page.getByRole("region", { name: "Assumptions" });
    const tenure = sheet.getByLabel("Years left");
    await tenure.fill("31");
    await expect(sheet.getByText("Tenure must be 30 years or less")).toBeVisible();
    await expect(tenure).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByTestId("gap-total")).toHaveText("₹3,78,490");

    await tenure.fill("");
    await expect(sheet.getByText("Enter the tenure")).toBeVisible();
    await expect(page.getByTestId("gap-total")).toHaveText("₹3,78,490");

    await tenure.fill("20");
    await expect(sheet.getByText("Enter the tenure")).toBeHidden();
  });

  test("your own spread overrides the band's; empty goes back to the band's", async ({ page }) => {
    await seedPersona(page, "P2");
    await page.goto("/dashboard#assumptions");
    const own = page.getByRole("region", { name: "Assumptions" }).getByLabel("Your spread (%)");
    await own.fill("2.85");
    await expect(page.getByTestId("current-rate")).toHaveText("8.85%"); // 6.00 + 2.85
    // Only the score's part counts: band rate 8.65% → 8.15%.
    await expect(page.getByTestId("above-band")).toContainText("8.65%");
    await expect(page.getByTestId("gap-total")).toHaveText("₹3,78,490");
    await own.fill("");
    await expect(page.getByTestId("current-rate")).toHaveText("8.65%");
    await expect(page.getByTestId("above-band")).toHaveCount(0);
  });

  test("editing the repo rate moves every rate (PRD F2 v0.8)", async ({ page }) => {
    await seedPersona(page, "P2");
    await page.goto("/dashboard#assumptions");
    const sheet = page.getByRole("region", { name: "Assumptions" });
    await expect(sheet).toContainText("Assumed spreads, shaped by Sure's blog example. Not bank data.");
    await sheet.getByLabel("Repo rate (%)").fill("6.5");
    await expect(page.getByTestId("current-rate")).toHaveText("9.15%");
    await expect(page.getByTestId("next-rate")).toHaveText("8.65%");
    await expect(sheet.getByText("Rate: 8.65%")).toBeVisible(); // 750 to 799: 6.50 + 2.15
  });

  test("an invalid field explains why other edits wait", async ({ page }) => {
    await seedPersona(page, "P2");
    await page.goto("/dashboard#assumptions");
    const sheet = page.getByRole("region", { name: "Assumptions" });
    await sheet.getByLabel("Years left").fill("abc");
    await expect(sheet.getByRole("status")).toContainText("Fix the field marked in orange");
  });

  test("edits survive a reload", async ({ page }) => {
    await seedPersona(page, "P2");
    await page.goto("/dashboard#assumptions");
    await page.getByRole("region", { name: "Assumptions" }).getByLabel("Spread for 750 to 799 (%)").fill("1.25");
    await expect(page.getByTestId("gap-total")).toHaveText("₹10,43,571");
    await page.reload();
    await expect(page.getByTestId("gap-total")).toHaveText("₹10,43,571");
  });

  test("top band: no gap, says so", async ({ page }) => {
    await seedPersona(page, "P2");
    await page.goto("/dashboard");
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem("scoreup:v1")!);
      raw.state.score = 812;
      localStorage.setItem("scoreup:v1", JSON.stringify(raw));
    });
    await page.reload();
    await expect(page.getByTestId("band")).toContainText("800+");
    await expect(page.getByTestId("points-to-next")).toHaveText("You are in the top band");
    await expect(page.getByTestId("gap-total")).toHaveCount(0);
  });

  test("without a persona it asks you to pick one", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("link", { name: "Pick a borrower" })).toHaveAttribute("href", "/");
  });

  test("reduced motion shows the final score at once", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, reducedMotion: "reduce" });
    try {
      await seedPersona(context, "P2");
      const page = await context.newPage();
      // Record every value the score element shows from its first paint on.
      await page.addInitScript(() => {
        const seen: string[] = ((window as unknown as { scoreSeen: string[] }).scoreSeen = []);
        new MutationObserver(() => {
          const t = document.querySelector("[data-testid=score]")?.textContent;
          if (t && seen.at(-1) !== t) seen.push(t);
        }).observe(document, { subtree: true, childList: true, characterData: true });
      });
      await page.goto("/dashboard");
      await expect(page.getByTestId("score")).toHaveText("735");
      await page.waitForTimeout(900); // longer than the 800 ms count-up
      expect(await page.evaluate(() => (window as unknown as { scoreSeen: string[] }).scoreSeen)).toEqual(["735"]);
    } finally {
      await context.close();
    }
  });
});

// T-025: the heading is the largest text on a phone (the LCP). It is in the server HTML, so
// it paints before the JS loads, and React keeps the same element after hydration, so the
// LCP is not reported again when the saved state arrives.
test("the heading paints before the JS loads and stays the same element after hydration", async ({ page, context }) => {
  await seedPersona(context, "P2");
  const html = await (await page.request.get("/dashboard")).text();
  expect(html.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1]).toBe("What your score is worth");

  await page.route("**/_next/static/chunks/**/*.js", async (r) => {
    await new Promise((res) => setTimeout(res, 3000));
    await r.continue();
  });
  await page.goto("/dashboard", { waitUntil: "commit" });
  const h1 = page.getByRole("heading", { level: 1, name: "What your score is worth" });
  await expect(h1).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.dataset.hydrated ?? "no")).not.toBe("true");
  await h1.evaluate((el) => ((el as HTMLElement & { painted?: boolean }).painted = true));

  await expect(page.getByTestId("score")).toBeVisible();
  await expect(page.getByText("Ananya's home loan · mock profile")).toBeVisible();
  expect(await h1.evaluate((el) => (el as HTMLElement & { painted?: boolean }).painted)).toBe(true);
});
