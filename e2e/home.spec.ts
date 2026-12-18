import { expect, test } from "@playwright/test";

// PRD F1 and F8: the chip is visible without scrolling, the footer carries the disclaimer.
test("home shows the Demo for Sure chip and the footer disclaimer", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/ScoreUp/);

  const chip = page.getByTestId("demo-chip");
  await expect(chip).toHaveText("Demo for Sure");
  await expect(chip).toBeInViewport();

  await expect(page.getByRole("contentinfo")).toContainText(
    "ScoreUp · Demo for Sure · not an official Sure product · Mock data only",
  );
});
