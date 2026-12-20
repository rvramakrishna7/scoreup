import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import type { PersonaId } from "../src/lib/personas/personas";
import type { StoredState } from "../src/lib/store/state";
import { NAV, gotoHydrated } from "./nav";
import { routes, type RouteEntry } from "./routes";
import { seedPersona } from "./seed";

// T-023 accessibility (PRD section 9: WCAG 2.2 AA, keyboard use, visible focus, contrast on the
// dark theme, screen reader labels on meters and charts; SPEC section 10: axe on every route, no
// serious or critical violations). Pages run with reduced motion so axe sees the final state,
// not an element halfway through an entrance (a fading item would fail contrast falsely).
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
/** More tab stops than any page has; reaching it fails the walk instead of stopping silently. */
const MAX_STOPS = 150;

async function open(browser: Browser, baseURL: string | undefined, path: string, persona?: PersonaId, state?: Partial<StoredState>) {
  const context = await browser.newContext({ baseURL, reducedMotion: "reduce" });
  if (persona) await seedPersona(context, persona, state);
  const page = await context.newPage();
  await gotoHydrated(page, path);
  return { context, page };
}

async function openRoute(browser: Browser, baseURL: string | undefined, route: RouteEntry) {
  const opened = await open(browser, baseURL, route.path, route.persona, route.state);
  // The first /api/funnel request boots the in-memory database, which can take over 5 s.
  if (route.ready) await expect(opened.page.getByTestId(route.ready).first()).toBeVisible({ timeout: 15_000 });
  return opened;
}

async function seriousViolations(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  return result.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(" ")).slice(0, 5) }));
}

/**
 * Checks the focused element: it is keyboard-focused (:focus-visible), on screen and not covered,
 * and focus changes its outline, box-shadow or border to a colour that is not transparent
 * (compared with the same element blurred, so a static shadow does not count). Focus is put back.
 */
async function checkFocusedElement(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { atBody: true as const, name: "", problems: [] as string[] };
    const label = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40);
    const name = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}:${label}`;
    const opaque = (c: string) => !/rgba\([^)]*,\s*0\)|transparent/.test(c);
    const read = () => {
      const s = getComputedStyle(el);
      return {
        outline:
          s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 && opaque(s.outlineColor)
            ? `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`
            : "",
        shadow: s.boxShadow === "none" ? "" : s.boxShadow,
        border: s.borderTopStyle !== "none" && parseFloat(s.borderTopWidth) > 0 ? s.borderTopColor : "",
      };
    };
    const problems: string[] = [];
    if (!el.matches(":focus-visible")) problems.push("not :focus-visible");
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) problems.push("zero size");
    else if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) problems.push("off screen");
    else {
      const x = Math.min(r.left + r.width / 2, innerWidth - 1);
      const y = Math.min(r.top + r.height / 2, innerHeight - 1);
      const hit = document.elementFromPoint(x, y);
      if (!hit || !(el.contains(hit) || hit.contains(el))) problems.push("covered");
    }
    const focused = read();
    el.blur();
    const blurred = read();
    el.focus();
    const ring =
      (focused.outline !== "" && focused.outline !== blurred.outline) ||
      (focused.shadow !== "" && focused.shadow !== blurred.shadow && opaque(focused.shadow)) ||
      (focused.border !== "" && focused.border !== blurred.border && opaque(focused.border));
    if (!ring) problems.push("no focus ring");
    return { atBody: false as const, name, problems };
  });
}

/** Presses Tab until `target` has focus, failing if the keyboard never reaches it. */
async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < MAX_STOPS; i++) {
    if (await target.evaluate((e) => e === document.activeElement).catch(() => false)) return;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused({ timeout: 1 });
}

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== "chromium", "accessibility checks run on Chromium only (SPEC section 10)");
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
      const problems: string[] = [];
      let stops = 0;
      let first: string | null = null;
      for (;;) {
        expect(stops, `more than ${MAX_STOPS} tab stops: the walk would stop early`).toBeLessThan(MAX_STOPS);
        await page.keyboard.press("Tab");
        const f = await checkFocusedElement(page);
        if (f.atBody || f.name === first) break; // left the page, or wrapped round
        first ??= f.name;
        stops++;
        for (const p of f.problems) problems.push(`${f.name}: ${p}`);
      }
      console.log(`${route.path}: ${stops} tab stops`);
      expect(stops).toBeGreaterThan(2); // the header links at least; an early stop at body shows here
      expect(problems).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test.describe("states not open on load", () => {
  test("axe: dashboard after a band cross, sheet open, with an invalid value", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, "/dashboard", "P2", { score: 752 });
    try {
      await expect(page.getByTestId("nudge-saving")).toBeVisible();
      await page.getByRole("button", { name: "See and change assumptions" }).click();
      const sheet = page.getByRole("region", { name: "Assumptions" });
      const field = sheet.getByLabel("Spread for 750 to 799 (%)");
      await field.fill("-1");
      // The error is announced (aria-live) and tied to the field (aria-describedby).
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await expect(field).toHaveAccessibleDescription(/.+/);
      expect(await seriousViolations(page)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test("axe: review details in edit mode with an error", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, "/review/details", "P2", { score: 752 });
    try {
      await page.getByRole("button", { name: "Edit details" }).click();
      await page.getByLabel("Outstanding (₹)").fill("");
      await page.getByRole("button", { name: "Save" }).click();
      await expect(page.getByRole("alert").first()).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test("axe: funnel with sample data", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, "/funnel");
    try {
      await page.getByLabel("Sample data").check();
      await expect(page.getByRole("status")).toContainText("Sample data: made-up counts");
      expect(await seriousViolations(page)).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

test.describe("keyboard paths (Tab, Enter, Space and arrows only)", () => {
  test("pick a borrower, open and close the assumptions, then ask Sure for a review", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, "/");
    try {
      await tabTo(page, page.getByTestId("persona-card").filter({ hasText: "Ananya" }));
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/dashboard$/, NAV);
      await expect(page.getByTestId("score")).toBeVisible();

      const toggle = page.getByRole("button", { name: "See and change assumptions" });
      await tabTo(page, toggle);
      await page.keyboard.press("Enter");
      const sheet = page.getByRole("region", { name: "Assumptions" });
      await expect(sheet.getByRole("heading", { name: "Assumptions" })).toBeFocused();
      await tabTo(page, sheet.getByRole("button", { name: "Done" }));
      await page.keyboard.press("Enter");
      await expect(sheet).toBeHidden();
      await expect(toggle).toBeFocused();
    } finally {
      await context.close();
    }

    // After a band cross: nudge → details → sent, by keyboard.
    const crossed = await open(browser, baseURL, "/dashboard", "P2", { score: 752 });
    try {
      const p = crossed.page;
      await tabTo(p, p.getByRole("link", { name: "Let Sure review my rate" }));
      await p.keyboard.press("Enter");
      await expect(p).toHaveURL(/\/review\/details$/, NAV);
      await tabTo(p, p.getByRole("button", { name: "Request review" }));
      await p.keyboard.press("Enter");
      await expect(p).toHaveURL(/\/review\/sent$/, NAV);
      await expect(p.getByRole("heading", { level: 1 })).toHaveText("Request received");
    } finally {
      await crossed.context.close();
    }
  });

  test("report check: Not mine → choose the issue with arrows → dispute help", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, "/report", "P3");
    try {
      await tabTo(page, page.getByTestId("report-item-flagged").nth(0).getByRole("button", { name: "Not mine" }));
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/report\/issue\?item=p3-pl&mark=not-mine$/, NAV);
      await tabTo(page, page.getByLabel("It is not mine"));
      await page.keyboard.press("ArrowDown");
      await expect(page.getByLabel("It is not mine")).not.toBeChecked();
      await tabTo(page, page.getByRole("button", { name: "Confirm issue" }));
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/report\/help\?item=p3-pl&issue=/, NAV);
      await tabTo(page, page.getByRole("button", { name: "Let Sure's team raise and follow up this dispute" }));
    } finally {
      await context.close();
    }
  });

  test("funnel: switch to sample data with Space", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, "/funnel");
    try {
      const sample = page.getByLabel("Sample data");
      await expect(sample).toBeEnabled({ timeout: 15_000 });
      await tabTo(page, sample);
      await page.keyboard.press("Space");
      await expect(sample).toBeChecked();
      await expect(page.getByRole("status")).toContainText("Sample data: made-up counts");
    } finally {
      await context.close();
    }
  });
});

test.describe("screen reader labels on meters and charts (PRD section 9)", () => {
  test("score, band bar, utilisation meters and streak have names and values", async ({ browser, baseURL }) => {
    const dash = await open(browser, baseURL, "/dashboard", "P2");
    try {
      const card = dash.page.getByRole("region", { name: "Credit score" });
      // The counting number is hidden from screen readers; the final value is read instead.
      await expect(card.getByTestId("score")).toHaveAttribute("aria-hidden", "true");
      await expect(card.locator(".sr-only")).toHaveText("735");
      await expect(dash.page.getByRole("img", { name: "Score band 700 to 749" })).toBeVisible();
    } finally {
      await dash.context.close();
    }

    const plan = await open(browser, baseURL, "/plan", "P2");
    try {
      const meters = plan.page.getByRole("meter");
      expect(await meters.count()).toBeGreaterThan(0);
      for (const m of await meters.all()) {
        await expect(m).toHaveAccessibleName(/ utilisation$/);
        await expect(m).toHaveAttribute("aria-valuetext", /^\d+% used, target 30%$/);
      }
      await expect(plan.page.getByRole("progressbar", { name: "Streak" })).toHaveAttribute("aria-valuetext", /^\d+ of \d+ months$/);
    } finally {
      await plan.context.close();
    }
  });

  test("funnel chart: every step's label and users are text, bars are decoration", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, "/funnel");
    try {
      await page.getByLabel("Sample data").check();
      await expect(page.getByRole("status")).toContainText("Sample data: made-up counts");
      const steps = page.getByTestId("funnel-steps").locator("li");
      await expect(steps.nth(1)).toBeVisible();
      expect(await steps.count()).toBeGreaterThan(1);
      for (const s of await steps.all()) {
        await expect(s.getByTestId("step-label")).not.toBeEmpty();
        await expect(s.getByTestId("step-users")).toHaveText(/^[\d,]+$/);
        await expect(s).toContainText("users");
      }
      await expect(page.getByTestId("step-drop").first()).toHaveText(/^\d+(\.\d+)?% dropped after the step before$/);
    } finally {
      await context.close();
    }
  });
});
