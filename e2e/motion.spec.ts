import { expect, test, type Browser } from "@playwright/test";
import type { PersonaId } from "../src/lib/personas/personas";
import type { StoredState } from "../src/lib/store/state";
import { routes } from "./routes";
import { seedPersona } from "./seed";

// T-022 motion polish (SPEC section 8, M2): micro-interactions and list entrances run
// without reduced motion, and none of them run with it (D-015).
type Motion = "reduce" | "no-preference";

async function open(browser: Browser, baseURL: string | undefined, path: string, reducedMotion: Motion, persona?: PersonaId, state?: Partial<StoredState>) {
  const context = await browser.newContext({ baseURL, reducedMotion });
  if (persona) await seedPersona(context, persona, state);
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

// Owner rule on D-056 (2026-12-20): the main heading and the key rupee number of each page
// appear at once. No animation on them or on any parent may start them below full opacity,
// so motion never delays the main content or the LCP budget (T-025). Motion stays on lists
// and small parts. Finished CSS animations with fill "both" stay in getAnimations(), so the
// check also sees entrances that already ran.
async function hiddenStarts(page: import("@playwright/test").Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("h1, [data-key-number]")].map((el) => ({
      el: el.tagName.toLowerCase() + (el.dataset.testid ? `[${el.dataset.testid}]` : ""),
      fades: document
        .getAnimations()
        .filter((a) => {
          const effect = a.effect as KeyframeEffect | null;
          const target = effect?.target;
          return (
            target instanceof Element &&
            target.contains(el) &&
            effect!.getKeyframes().some((k) => k.opacity !== undefined && Number(k.opacity) < 1)
          );
        })
        .map((a) => (a as CSSAnimation).animationName ?? "animation"),
    })),
  );
}

for (const r of routes) {
  test(`heading and key rupee number appear at once on ${r.path}`, async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, r.path, "no-preference", r.persona, r.state);
    try {
      if (r.ready) await expect(page.getByTestId(r.ready).first()).toBeVisible({ timeout: 15_000 });
      const found = await hiddenStarts(page);
      expect(found.some((f) => f.el.startsWith("h1"))).toBe(true);
      for (const f of found) expect(f, `${f.el} starts hidden`).toEqual({ el: f.el, fades: [] });
    } finally {
      await context.close();
    }
  });
}

test("the nudge's rupee number appears at once after a band cross", async ({ browser, baseURL }) => {
  const { context, page } = await open(browser, baseURL, "/dashboard", "no-preference", "P2", { score: 752 });
  try {
    await expect(page.getByTestId("nudge-saving")).toBeVisible();
    await expect(page.getByTestId("nudge-saving")).toHaveAttribute("data-key-number", "");
    const found = await hiddenStarts(page);
    for (const f of found) expect(f, `${f.el} starts hidden`).toEqual({ el: f.el, fades: [] });
    // The band-cross moment stays: the nudge still gets its highlight ring.
    const names = await page
      .getByRole("region", { name: "You moved up a band" })
      .evaluate((e) => e.getAnimations().map((a) => (a as CSSAnimation).animationName));
    expect(names).toContain("nudge-highlight");
  } finally {
    await context.close();
  }
});
