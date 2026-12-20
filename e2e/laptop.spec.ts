import { expect, test, type Locator, type Page } from "@playwright/test";
import type { PersonaId } from "../src/lib/personas/personas";
import type { StoredState } from "../src/lib/store/state";
import { gotoHydrated } from "./nav";
import { seedPersona } from "./seed";

// T-024 laptop layouts (SPEC section 6, approved mockup "4. Laptop": two columns, 1fr / 1.05fr,
// dashboard left and the step panel right). At 1440 px the pairs below sit side by side; at
// 375 px the same pages are one column (the layout spec checks there is no overflow).
type Box = { x: number; y: number; width: number; height: number };

async function box(l: Locator): Promise<Box> {
  await expect(l).toBeVisible();
  return (await l.boundingBox())!;
}

/** `right` starts to the right of `left`'s right edge and their rows overlap. */
async function expectSideBySide(left: Locator, right: Locator) {
  const a = await box(left);
  const b = await box(right);
  expect(b.x, "right column starts after the left one").toBeGreaterThanOrEqual(a.x + a.width);
  expect(b.y, "the two columns share a row").toBeLessThan(a.y + a.height);
}

/** `lower` starts below `upper` (one column). */
async function expectStacked(upper: Locator, lower: Locator) {
  const a = await box(upper);
  const b = await box(lower);
  expect(b.y).toBeGreaterThanOrEqual(a.y + a.height);
}

async function openAt(page: Page, width: number, path: string, persona?: PersonaId, state?: Partial<StoredState>) {
  await page.setViewportSize({ width, height: 900 });
  if (persona) await seedPersona(page, persona, state);
  await gotoHydrated(page, path);
  // B-008: list items rise in with a transform (D-056); measure once every animation on the
  // page has finished, so boxes compare layout, not a frame of the rise-in.
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
}

const crossed = { score: 752 };

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== "chromium", "layout geometry runs on Chromium; layout.spec covers both engines");
});

test.describe("1440 px: two columns where useful", () => {
  test("home: the three persona cards sit in one row; the rest is one column", async ({ page }) => {
    await openAt(page, 1440, "/");
    const cards = page.getByTestId("persona-card");
    await expect(cards).toHaveCount(3);
    const [a, b, c] = [await box(cards.nth(0)), await box(cards.nth(1)), await box(cards.nth(2))];
    expect(Math.abs(a.y - b.y)).toBeLessThan(2);
    expect(Math.abs(b.y - c.y)).toBeLessThan(2);
    expect(b.x).toBeGreaterThanOrEqual(a.x + a.width);
    expect(c.x).toBeGreaterThanOrEqual(b.x + b.width);
    await expectStacked(page.getByRole("heading", { level: 1 }), cards.nth(0));
  });

  test("dashboard: score left, nudge right", async ({ page }) => {
    await openAt(page, 1440, "/dashboard", "P2", crossed);
    await expectSideBySide(page.getByRole("region", { name: "Credit score" }), page.getByRole("region", { name: "You moved up a band" }));
  });

  test("review step 1: dashboard summary left, step panel right", async ({ page }) => {
    await openAt(page, 1440, "/review/details", "P2", crossed);
    const summary = page.getByRole("complementary", { name: "Your score just moved up a band." });
    await expectSideBySide(summary, page.getByTestId("step-panel"));
    await expect(summary.getByTestId("aside-score")).toHaveText("752");
    await expect(summary).toContainText("Sure could help you save");
    await expect(summary.getByTestId("aside-saving")).toHaveText("₹3,78,490");
    await expect(summary.getByTestId("aside-saving")).toHaveAttribute("href", "/dashboard#assumptions");
    await expect(summary.getByRole("link", { name: "Edit assumptions" })).toHaveAttribute("href", "/dashboard#assumptions");
    // The step comes first in the DOM, so its h1 is read before the summary (D-058).
    const panelFirst = await page
      .getByTestId("step-panel")
      .evaluate((panel) => !!(panel.compareDocumentPosition(document.querySelector("aside")!) & Node.DOCUMENT_POSITION_FOLLOWING));
    expect(panelFirst).toBe(true);

  });

  // S-001 (owner, 2026-12-20): once the request is sent, the summary shows that Sure is
  // reviewing the rate, not an offer, and keeps the saving.
  test("review step 2: the summary shows the request is with Sure", async ({ page }) => {
    await openAt(page, 1440, "/review/sent", "P2", { ...crossed, reviewRequested: true });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Request received");
    const summary = page.getByRole("complementary", { name: "Your score just moved up a band." });
    await expectSideBySide(summary, page.getByTestId("step-panel"));
    await expect(summary).toContainText("Sure is reviewing your rate");
    await expect(summary.getByTestId("aside-saving")).toHaveText("₹3,78,490");
    await expect(summary.getByTestId("aside-saving")).toHaveAttribute("href", "/dashboard#assumptions");
    await expect(summary).toContainText("if your bank lowers your rate");
    await expect(summary).not.toContainText("Sure could help you save");
    await expect(summary).not.toContainText("if your bank reviews your rate");
  });

  test("plan: steps left, card use and due dates right", async ({ page }) => {
    await openAt(page, 1440, "/plan", "P2");
    await expectSideBySide(page.getByTestId("plan-actions"), page.getByRole("region", { name: "Card use" }));
  });

  test("case study: contents left, sections right", async ({ page }) => {
    await openAt(page, 1440, "/case-study");
    await expectSideBySide(page.getByRole("navigation", { name: "On this page" }), page.locator("section").first());
  });
});

test.describe("375 px: one column", () => {
  test("home cards, dashboard, plan and case study stack", async ({ page }) => {
    await openAt(page, 375, "/");
    await expectStacked(page.getByTestId("persona-card").nth(0), page.getByTestId("persona-card").nth(1));

    await openAt(page, 375, "/dashboard", "P2", crossed);
    await expectStacked(page.getByRole("region", { name: "Credit score" }), page.getByRole("region", { name: "You moved up a band" }));

    await openAt(page, 375, "/plan", "P2");
    await expectStacked(page.getByTestId("plan-actions"), page.getByRole("region", { name: "Card use" }));

    await openAt(page, 375, "/case-study");
    await expectStacked(page.getByRole("navigation", { name: "On this page" }), page.locator("section").first());
  });

  test("review steps show only the step panel below lg (the summary is the dashboard itself)", async ({ page }) => {
    await openAt(page, 375, "/review/details", "P2", crossed);
    await expect(page.getByTestId("step-panel")).toBeVisible();
    await expect(page.getByRole("complementary")).toBeHidden();
    // 1023 px is the widest size below lg (1024 px): still one column.
    await page.setViewportSize({ width: 1023, height: 900 });
    await expect(page.getByTestId("step-panel")).toBeVisible();
    await expect(page.getByRole("complementary")).toBeHidden();
  });
});
