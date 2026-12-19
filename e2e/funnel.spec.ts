import { expect, test, type Page } from "@playwright/test";
import { FUNNELS } from "../src/lib/funnel/definitions";
import { SAMPLE_FUNNELS } from "../src/lib/funnel/sample";
import { seedPersona } from "./seed";

// T-011 (F7): /funnel reads real stored events; "Only my session" shows my own clicks.
// The e2e server stores events in PGlite (DATABASE_URL=pglite://memory).

const users = (page: Page) => page.getByTestId("step-users").allInnerTexts();

/** Counts /api/events requests and their answers, so a test can wait until all are stored. */
function recordEvents(page: Page, lastEvent: string) {
  let requests = 0;
  let sawLast = false;
  const statuses: number[] = [];
  page.on("request", (r) => {
    if (!r.url().endsWith("/api/events")) return;
    requests++;
    if (r.postData()?.includes(`"${lastEvent}"`)) sawLast = true;
  });
  page.on("response", (r) => {
    if (r.url().endsWith("/api/events")) statuses.push(r.status());
  });
  // Done once the last event was sent and every request so far answered 202.
  return () => sawLast && statuses.length === requests && statuses.every((s) => s === 202);
}
// Counts come from the database through the dev server; under 12 workers a read can take
// longer than the default 5 s (same budget as e2e/events.spec.ts).
const NET = 15_000;

test("my review clicks appear with Only my session", async ({ page }) => {
  const allStored = recordEvents(page, "sure_review_requested");
  await seedPersona(page, "P2", { score: 752 });
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Let Sure review my rate" }).click();
  await page.getByRole("button", { name: "Request review" }).click();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  // Every batch (however the 2 s timer split them) must be stored before the funnel reads.
  await expect.poll(allStored, { timeout: NET }).toBe(true);

  await page.goto("/funnel");
  await page.getByLabel("Only my session").check();
  // This browser did all 4 review steps once: 1, 1, 1, 1.
  await expect.poll(() => users(page), { timeout: NET }).toEqual(["1", "1", "1", "1"]);
  await expect(page.getByTestId("key-conversion")).toContainText("Requested a Sure review");
  // Counts only: no anon id or other raw id on the page.
  const anon = await page.evaluate(() => JSON.parse(localStorage.getItem("scoreup:v1")!).state.anonId as string);
  expect(await page.locator("body").innerText()).not.toContain(anon);
});

test("review flow is first and the flow picker switches flows", async ({ page }) => {
  await page.goto("/funnel");
  await expect(page.getByLabel("Flow")).toHaveValue("review");
  await page.getByLabel("Flow").selectOption("activation");
  const labels = FUNNELS.find((f) => f.flow === "activation")!.steps.map((s) => s.label);
  await expect(page.getByTestId("step-label")).toHaveText(labels, { timeout: NET });
  await expect(page.getByTestId("step-label").nth(1)).toHaveText("Picked a borrower"); // matches "Pick a borrower to try" on the home page
});

test("Sample data shows the banner and the fixed sample counts, and turns Only my session off", async ({ page }) => {
  await page.goto("/funnel");
  await page.getByLabel("Only my session").check();
  await page.getByLabel("Sample data").check();
  await expect(page.getByRole("status")).toContainText("Sample data: made-up counts");
  await expect(page.getByText("Date range and Only my session are off while Sample data is on.")).toBeVisible();
  // Sample counts for review from src/lib/funnel/sample.ts, in Indian number format.
  const expected = SAMPLE_FUNNELS.review.map((n) => n.toLocaleString("en-IN"));
  await expect.poll(() => users(page)).toEqual(expected);
  await expect(page.getByLabel("Only my session")).toBeDisabled();
  await expect(page.getByLabel("Only my session")).not.toBeChecked();
  // Drop from 1,200 to 540 is (1200 - 540) / 1200 = 55%.
  await expect(page.getByTestId("step-drop").first()).toContainText("55%");
});

test("a fresh browser with Only my session sees the empty state, not an error", async ({ page }) => {
  await page.goto("/funnel");
  await page.getByLabel("Only my session").check();
  await expect(page.getByTestId("funnel-empty")).toBeVisible({ timeout: NET });
  // The steps still show, at 0.
  await expect.poll(() => users(page)).toEqual(["0", "0", "0", "0"]);
  await expect(page.getByTestId("funnel-error")).toHaveCount(0);
});

test("changing the date range asks for that range (IST days, fixed clock)", async ({ page }) => {
  // 2026-12-19 12:00 IST. Last 7 days including today: 2026-12-13 to 2026-12-19.
  await page.clock.setFixedTime(new Date("2026-12-19T06:30:00Z"));
  // Default first: last 30 days including today, 2026-12-19 - 29 days = 2026-11-20.
  const first = page.waitForRequest((r) => r.url().includes("/api/funnel"));
  await page.goto("/funnel");
  const firstUrl = new URL((await first).url());
  expect(firstUrl.searchParams.get("from")).toBe("2026-11-20");
  expect(firstUrl.searchParams.get("to")).toBe("2026-12-19");
  const req = page.waitForRequest((r) => r.url().includes("/api/funnel") && r.url().includes("from=2026-12-13"));
  await page.getByLabel("Date range").selectOption("7");
  const url = new URL((await req).url());
  expect(url.searchParams.get("to")).toBe("2026-12-19");
  expect(url.searchParams.get("flow")).toBe("review");
});

test("Only my session sends the anon id in the header, never in the URL", async ({ page }) => {
  await page.goto("/funnel");
  const req = page.waitForRequest((r) => r.url().includes("/api/funnel") && r.url().includes("mine=1"));
  await page.getByLabel("Only my session").check();
  const r = await req;
  expect(r.headers()["x-scoreup-anon"]).toMatch(/^[0-9a-f-]{36}$/);
  expect(r.url()).not.toContain(r.headers()["x-scoreup-anon"]);
});

test("when the funnel API is down the page says so calmly", async ({ page }) => {
  await page.route("**/api/funnel**", (route) => route.fulfill({ status: 503, body: "{}" }));
  await page.goto("/funnel");
  await expect(page.getByTestId("funnel-error")).toHaveText("Funnel data is not available right now. Try again later.", { timeout: NET });
  await expect(page.getByLabel("Sample data")).toBeEnabled();
});

test("opening /funnel sends funnel_viewed", async ({ page }) => {
  const sent = page.waitForRequest((r) => r.url().endsWith("/api/events") && r.postData()!.includes("funnel_viewed"));
  await page.goto("/funnel");
  const body = (await sent).postDataJSON() as { events: { name: string; props: unknown }[] };
  expect(body.events.find((e) => e.name === "funnel_viewed")!.props).toEqual({ mine: false, sample: false });
});
