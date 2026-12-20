import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { NAV, gotoHydrated } from "./nav";
import { routes, type RouteEntry } from "./routes";
import { seedPersona } from "./seed";

// T-023 accessibility (PRD section 9: WCAG 2.2 AA; SPEC section 10: axe on every route, no
// serious or critical violations). Pages run with reduced motion so axe sees the final state,
// not an element halfway through an entrance (a fading item would fail contrast falsely).
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function openRoute(browser: Browser, baseURL: string | undefined, route: RouteEntry) {
  const context = await browser.newContext({ baseURL, reducedMotion: "reduce" });
  if (route.persona) await seedPersona(context, route.persona, route.state);
  const page = await context.newPage();
  await page.goto(route.path, { waitUntil: "load" });
  await page.waitForSelector("html[data-hydrated='true']");
  // The first /api/funnel request boots the in-memory database, which can take over 5 s.
  if (route.ready) await expect(page.getByTestId(route.ready).first()).toBeVisible({ timeout: 15_000 });
  return { context, page };
}

async function seriousViolations(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return result.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(" ")).slice(0, 5) }));
}

/** The focused element shows a visible focus ring (outline or box-shadow). */
async function focusRingVisible(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { tag: "body", visible: false };
    const s = getComputedStyle(el);
    const outline = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0;
    const shadow = s.boxShadow !== "none";
    return { tag: el.tagName.toLowerCase() + (el.textContent ? `:${el.textContent.trim().slice(0, 30)}` : ""), visible: outline || shadow };
  });
}

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== "chromium", "accessibility checks run on Chromium only (CI also runs them there)");
});

for (const route of routes) {
  test(`axe: no serious or critical violations on ${route.path}`, async ({ browser, baseURL }) => {
    const { context, page } = await openRoute(browser, baseURL, route);
    try {
      expect(await seriousViolations(page)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test(`keyboard: every focus stop on ${route.path} shows a focus ring`, async ({ browser, baseURL }) => {
    const { context, page } = await openRoute(browser, baseURL, route);
    try {
      const missing: string[] = [];
      let stops = 0;
      // Walk the page's tab order (capped, so a focus trap fails instead of hanging).
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press("Tab");
        const atBody = await page.evaluate(() => document.activeElement === document.body);
        if (atBody) break;
        stops++;
        const ring = await focusRingVisible(page);
        if (!ring.visible) missing.push(ring.tag);
      }
      expect(stops).toBeGreaterThan(0);
      expect(missing).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

// States that routes.ts does not open on load.
test("axe: dashboard with the assumptions sheet open and after a band cross", async ({ browser, baseURL }) => {
  const { context, page } = await openRoute(browser, baseURL, {
    path: "/dashboard",
    motionOnLoad: true,
    persona: "P2",
    state: { score: 752 },
    ready: "nudge-saving",
  });
  try {
    await page.getByRole("button", { name: "See and change assumptions" }).click();
    await expect(page.getByRole("region", { name: "Assumptions" })).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  } finally {
    await context.close();
  }
});

test("keyboard: pick a borrower and ask Sure for a review without a mouse", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, reducedMotion: "reduce" });
  const page = await context.newPage();
  try {
    await gotoHydrated(page, "/");
    // Tab to the first borrower card and press Enter.
    const card = page.getByTestId("persona-card").first();
    for (let i = 0; i < 40 && !(await card.evaluate((e) => e === document.activeElement)); i++) {
      await page.keyboard.press("Tab");
    }
    await expect(card).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/dashboard$/, NAV);
    await expect(page.getByTestId("score")).toBeVisible();

    // Open the assumptions sheet with the keyboard; focus moves to its heading.
    const open = page.getByRole("button", { name: "See and change assumptions" });
    await open.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Assumptions" })).toBeFocused();
  } finally {
    await context.close();
  }
});
