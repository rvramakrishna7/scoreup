import { type Browser, type Page, expect, test } from "@playwright/test";
import { routes } from "./routes";
import { seedPersona } from "./seed";

// T-025 (SPEC section 10, PRD M2 speed): Lighthouse needs CLS under 0.1 ("good"). Content
// that arrives after hydration or a fetch must not push what is already on screen. The sum
// of every shift is checked, which is never less than Lighthouse's session-window CLS.
test.beforeEach(({ browserName }) => {
  test.skip(browserName !== "chromium", "layout-shift entries are Chromium only");
});

async function phone(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({
    baseURL,
    // Lighthouse's mobile device (Moto G Power): 412 x 823 at 1.75x.
    viewport: { width: 412, height: 823 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1.75,
  });
  await context.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
        if (!e.hadRecentInput) w.__cls += e.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  return context;
}

async function shiftAfterLoad(page: Page, ready?: string) {
  if (ready) await expect(page.getByTestId(ready)).toBeVisible();
  await expect(page.locator("html[data-hydrated='true']")).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500); // late shifts (a notice after hydration, fetched data)
  return page.evaluate(() => (window as unknown as { __cls: number }).__cls);
}

for (const route of routes) {
  test(`layout shift under 0.1 on ${route.path} (phone, first visit)`, async ({ browser, baseURL }) => {
    const context = await phone(browser, baseURL);
    try {
      if (route.persona) await seedPersona(context, route.persona, route.state);
      const page = await context.newPage();
      await page.goto(route.path, { waitUntil: "load" });
      expect(await shiftAfterLoad(page, route.ready)).toBeLessThan(0.1);
    } finally {
      await context.close();
    }
  });
}

// Lighthouse has no saved persona, so it measures these pages in their "No borrower picked
// yet" state.
for (const route of routes.filter((r) => r.persona)) {
  test(`layout shift under 0.1 on ${route.path} (phone, no persona yet)`, async ({ browser, baseURL }) => {
    const context = await phone(browser, baseURL);
    try {
      const page = await context.newPage();
      await page.goto(route.path, { waitUntil: "load" });
      await expect(page.getByRole("heading", { name: "No borrower picked yet" })).toBeVisible();
      expect(await shiftAfterLoad(page)).toBeLessThan(0.1);
    } finally {
      await context.close();
    }
  });
}

// On a fresh database the funnel loads empty (Lighthouse on a new preview sees this). The
// message that comes with the data must not push the funnel heading down; same for an error.
// The heading's position is compared directly, because CLS only counts what is in view.
for (const state of ["empty", "error"] as const) {
  test(`the funnel heading stays put when the data is ${state}`, async ({ browser, baseURL }) => {
    const context = await phone(browser, baseURL);
    try {
      const page = await context.newPage();
      let release!: () => void;
      const held = new Promise<void>((r) => (release = r));
      await page.route("**/api/funnel?*", async (route) => {
        await held;
        if (state === "error") return route.fulfill({ status: 500, body: "{}" });
        const res = await route.fetch();
        const body = (await res.json()) as { steps: { users: number }[] };
        for (const s of body.steps) s.users = 0;
        await route.fulfill({ response: res, json: body });
      });
      await page.goto("/funnel", { waitUntil: "load" });
      await expect(page.locator("html[data-hydrated='true']")).toBeAttached();
      const heading = page.locator("#flow-heading");
      const before = (await heading.boundingBox())!.y;
      release();
      await expect(page.getByTestId(state === "empty" ? "funnel-empty" : "funnel-error")).toBeVisible();
      expect((await heading.boundingBox())!.y).toBe(before);
      expect(await shiftAfterLoad(page)).toBeLessThan(0.1);
    } finally {
      await context.close();
    }
  });
}

// T-025 and T-028 (D-059, D-061): pages whose heading does not depend on saved state have it
// in the server HTML, so it paints before the JS loads (the LCP on a phone). React keeps the
// same element after hydration, so the LCP is not reported again when the state arrives.
const serverHeadings = [
  { path: "/dashboard", h1: "What your score is worth", persona: "P2" as const, ready: "score", line: "Ananya's home loan · mock profile" },
  { path: "/review/details", h1: "Confirm your loan details", persona: "P2" as const, ready: "loan-details", line: null },
  { path: "/report", h1: "Your mock credit report", persona: "P3" as const, ready: "report-items", line: null },
  { path: "/plan", h1: "Your plan", persona: "P2" as const, ready: "plan-actions", line: "For Ananya · mock profile" },
];

for (const s of serverHeadings) {
  for (const width of [412, 1440]) {
    for (const withPersona of [true, false]) {
      const state = withPersona ? "with a persona" : "with no persona yet (what Lighthouse sees)";
      test(`${s.path} at ${width} px, ${state}: the server heading stays the same element in the same place`, async ({ page, context }) => {
        await page.setViewportSize({ width, height: 900 });
        // The step panel slides in with a transform (not a layout shift); reduced motion turns
        // it off so the boxes compare layout only.
        await page.emulateMedia({ reducedMotion: "reduce" });
        if (withPersona) await seedPersona(context, s.persona, s.path === "/review/details" ? { score: 752 } : {});
        const html = await (await page.request.get(s.path)).text();
        expect(html.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1]).toBe(s.h1);

        await page.route("**/_next/static/chunks/**/*.js", async (r) => {
          await new Promise((res) => setTimeout(res, 3000));
          await r.continue();
        });
        await page.goto(s.path, { waitUntil: "commit" });
        const h1 = page.getByRole("heading", { level: 1, name: s.h1, exact: true });
        await expect(h1).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.dataset.hydrated ?? "no")).not.toBe("true");
        await page.evaluate(() => document.fonts.ready);
        await h1.evaluate((el) => ((el as HTMLElement & { painted?: boolean }).painted = true));
        const before = await h1.boundingBox();

        if (withPersona) {
          await expect(page.getByTestId(s.ready)).toBeVisible();
          if (s.line) await expect(page.getByText(s.line)).toBeVisible();
        } else {
          await expect(page.getByRole("heading", { level: 2, name: "No borrower picked yet" })).toBeVisible();
        }
        expect(await h1.evaluate((el) => (el as HTMLElement & { painted?: boolean }).painted)).toBe(true);
        expect(await h1.boundingBox()).toEqual(before);
      });
    }
  }
}
