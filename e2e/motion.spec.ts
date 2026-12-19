import { expect, test, type Browser } from "@playwright/test";
import type { PersonaId } from "../src/lib/personas/personas";
import { seedPersona } from "./seed";

// T-022 motion polish (SPEC section 8, M2): micro-interactions and list entrances run
// without reduced motion, and none of them run with it (D-015).
type Motion = "reduce" | "no-preference";

async function open(browser: Browser, baseURL: string | undefined, path: string, reducedMotion: Motion, persona?: PersonaId) {
  const context = await browser.newContext({ baseURL, reducedMotion });
  if (persona) await seedPersona(context, persona);
  const page = await context.newPage();
  await page.goto(path, { waitUntil: "load" });
  await page.waitForSelector("html[data-hydrated='true']");
  return { context, page };
}

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== "chromium", "motion checks run on Chromium only (SPEC section 10)");
});

for (const motion of ["no-preference", "reduce"] as const) {
  const on = motion === "no-preference";

  test(`buttons ease and press in (${motion})`, async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, "/", motion);
    try {
      const card = page.getByTestId("persona-card").first();
      await expect(card).toBeVisible();
      const duration = await card.evaluate((e) => getComputedStyle(e).transitionDuration);
      if (on) expect(duration).not.toBe("0s");
      else expect(duration).toBe("0s");

      const box = (await card.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(250); // longer than the 150 ms press transition
      const transform = await card.evaluate((e) => getComputedStyle(e).transform);
      if (on) {
        // matrix(a, b, c, d, e, f): a is the x scale; the press scales to 0.98.
        const scale = Number(/matrix\(([^,]+)/.exec(transform)?.[1]);
        expect(scale).toBeCloseTo(0.98, 2);
      } else {
        expect(transform).toBe("none");
      }
    } finally {
      await context.close();
    }
  });

  test(`lists enter one item after another (${motion})`, async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, "/plan", motion, "P2");
    try {
      await expect(page.getByTestId("plan-actions")).toBeVisible();
      const items = await page.getByTestId("plan-action").evaluateAll((els) =>
        els.map((e) => ({ name: getComputedStyle(e).animationName, delay: getComputedStyle(e).animationDelay })),
      );
      expect(items.length).toBeGreaterThan(1);
      if (on) {
        for (const i of items) expect(i.name).toBe("rise-in");
        const delays = items.map((i) => parseFloat(i.delay));
        // Each item starts 60 ms after the one before (D-056).
        for (let k = 1; k < delays.length; k++) expect(delays[k] - delays[k - 1]).toBeCloseTo(0.06, 3);
      } else {
        for (const i of items) expect(i.name).toBe("none");
      }
    } finally {
      await context.close();
    }
  });

  test(`the assumptions sheet slides in when opened (${motion})`, async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, "/dashboard", motion, "P2");
    try {
      await page.getByRole("button", { name: "See and change assumptions" }).click();
      const sheet = page.getByRole("region", { name: "Assumptions" });
      await expect(sheet).toBeVisible();
      const names = await sheet.evaluate((e) => e.getAnimations().map((a) => (a as CSSAnimation).animationName));
      if (on) expect(names).toContain("sheet-in");
      else expect(names).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
