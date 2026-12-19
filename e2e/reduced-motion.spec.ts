import { expect, test, type Browser, type Page } from "@playwright/test";
import { routes, type RouteEntry } from "./routes";
import { seedPersona } from "./seed";

// Reduced motion is emulated, never inferred from CSS. The page must be loaded and
// hydrated first, so JS-driven animations (count-up) have had their chance to start.
// - "reduce": 50 ms later no animation is running and every count-up shows its final
//   value; 300 ms later the values are still final (a JS count-up would have reset them).
// - "no-preference": pages that animate on load have running animations.
const readMotion = () => ({
  running: document.getAnimations().filter((a) => a.playState === "running").length,
  // A short entrance animation may have finished by the time hydration completes;
  // with fill-mode "both" it is still listed, so "any animation" proves motion ran.
  total: document.getAnimations().length,
  countUps: [...document.querySelectorAll<HTMLElement>("[data-count-to]")].map((e) => ({
    shown: e.textContent?.trim() ?? "",
    target: e.dataset.countTo ?? "",
  })),
});

async function openHydrated(browser: Browser, baseURL: string | undefined, route: RouteEntry, reducedMotion: "reduce" | "no-preference") {
  const context = await browser.newContext({ baseURL, reducedMotion });
  if (route.persona) await seedPersona(context, route.persona, route.state);
  // Record every text a count-up shows from first paint, to see whether it really counted.
  await context.addInitScript(() => {
    const seen: string[] = ((window as unknown as { countSeen: string[] }).countSeen = []);
    new MutationObserver(() => {
      for (const e of document.querySelectorAll("[data-count-to]")) {
        const t = e.textContent?.trim() ?? "";
        if (t && seen.at(-1) !== t) seen.push(t);
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  const page: Page = await context.newPage();
  await page.goto(route.path, { waitUntil: "load" });
  await page.waitForSelector("html[data-hydrated='true']");
  // The first /api/funnel request of a run boots the in-memory database (PGlite), which can
    // take over 5 s under parallel load; the check itself is unchanged.
    if (route.ready) await expect(page.getByTestId(route.ready)).toBeVisible({ timeout: 15_000 });
  return { context, page };
}

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== "chromium", "reduced motion runs on Chromium only (SPEC section 10)");
});

for (const route of routes) {
  test(`reduced motion: ${route.path} shows its final state at once`, async ({ browser, baseURL }) => {
    const { context, page } = await openHydrated(browser, baseURL, route, "reduce");
    try {
      await page.waitForTimeout(50);
      const first = await page.evaluate(readMotion);
      console.log(`${route.path} reduce: running=${first.running} total=${first.total} countUps=${first.countUps.length}`);
      expect(first.running).toBe(0);
      expect(first.total).toBe(0);
      if (route.countUp) expect(first.countUps.length).toBeGreaterThan(0);
      for (const c of first.countUps) expect(c.shown).toBe(c.target);

      await page.waitForTimeout(250);
      const later = await page.evaluate(readMotion);
      expect(later.running).toBe(0);
      for (const c of later.countUps) expect(c.shown).toBe(c.target);
      if (route.countUp) {
        const seen = await page.evaluate(() => (window as unknown as { countSeen: string[] }).countSeen);
        expect(seen, "count-up must show only its final value").toEqual(first.countUps.map((c) => c.target));
      }
    } finally {
      await context.close();
    }
  });

  if (route.motionOnLoad) {
    test(`motion: ${route.path} animates without reduced motion`, async ({ browser, baseURL }) => {
      const { context, page } = await openHydrated(browser, baseURL, route, "no-preference");
      try {
        const r = await page.evaluate(readMotion);
        console.log(`${route.path} no-preference: running=${r.running} total=${r.total}`);
        expect(r.total).toBeGreaterThan(0);
        if (route.countUp) {
          await page.waitForTimeout(900); // longer than the 800 ms count-up
          const seen = await page.evaluate(() => (window as unknown as { countSeen: string[] }).countSeen);
          const end = await page.evaluate(readMotion);
          console.log(`${route.path} count-up values seen: ${seen.length}`);
          expect(seen.length, "count-up must pass through several values").toBeGreaterThan(5);
          for (const c of end.countUps) expect(c.shown).toBe(c.target);
        }
      } finally {
        await context.close();
      }
    });
  }
}
