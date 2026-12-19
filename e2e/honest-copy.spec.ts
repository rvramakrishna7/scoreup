import { expect, test } from "@playwright/test";
import { routes } from "./routes";
import { seedPersona } from "./seed";

// CR-005 (D-040): taps send anonymous usage events, so no page may claim that nothing at
// all is sent. Demo lines must say "to Sure".

const OVERCLAIM = /nothing (is|was) sent(?! to Sure)|sends? (?:anything|nothing)(?! to Sure)/i;

for (const route of routes) {
  test(`no "nothing is sent" overclaim on ${route.path}`, async ({ page }) => {
    if (route.persona) await seedPersona(page, route.persona, route.state);
    await page.goto(route.path);
    await page.waitForSelector("html[data-hydrated='true']");
    // The first /api/funnel request of a run boots the in-memory database (PGlite), which can
    // take over 5 s under parallel load; the check itself is unchanged.
    if (route.ready) await expect(page.getByTestId(route.ready)).toBeVisible({ timeout: 15_000 });
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(OVERCLAIM);
  });
}

test("the switch confirmation also says to Sure", async ({ page }) => {
  await seedPersona(page, "P2", { score: 752, reviewRequested: true });
  await page.goto("/review/sent");
  await page.getByRole("button", { name: "Explore a switch with Sure" }).click();
  expect(await page.locator("body").innerText()).not.toMatch(OVERCLAIM);
});
