import { expect, test } from "@playwright/test";
import { routes } from "./routes";

// Reduced motion is emulated, never inferred from CSS. 50 ms after the page loads:
// - with "reduce": no animation is running and every count-up shows its final value;
// - with "no-preference": pages that animate on load have running animations.
const readMotion = () => ({
  running: document.getAnimations().filter((a) => a.playState === "running").length,
  countUps: [...document.querySelectorAll<HTMLElement>("[data-count-to]")].map((e) => ({
    shown: e.textContent?.trim() ?? "",
    target: e.dataset.countTo ?? "",
  })),
});

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== "chromium", "reduced motion runs on Chromium only (SPEC section 10)");
});

for (const route of routes) {
  test(`reduced motion: ${route.path} shows its final state at once`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto(route.path, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(50);
    const r = await page.evaluate(readMotion);
    console.log(`${route.path} reduce: running=${r.running}`);
    expect(r.running).toBe(0);
    for (const c of r.countUps) expect(c.shown).toBe(c.target);
    await context.close();
  });

  if (route.motionOnLoad) {
    test(`motion: ${route.path} animates without reduced motion`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({ baseURL, reducedMotion: "no-preference" });
      const page = await context.newPage();
      await page.goto(route.path, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(50);
      const r = await page.evaluate(readMotion);
      console.log(`${route.path} no-preference: running=${r.running}`);
      expect(r.running).toBeGreaterThan(0);
      await context.close();
    });
  }
}
