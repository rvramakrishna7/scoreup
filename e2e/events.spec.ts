import { expect, test, type Page } from "@playwright/test";
import { NAV, gotoHydrated } from "./nav";
import { seedPersona } from "./seed";

// T-009: the pages send catalog events to POST /api/events, and the server stores them
// (202 means stored). The e2e server runs with DATABASE_URL=pglite://memory.

// Waits on the network: generous, because a loaded machine (many workers) makes the
// PGlite server slow. The assertions themselves do not change.
const NET = 15_000;

type Sent = { name: string; props: Record<string, unknown>; persona: string | null; flow: string | null; step: number | null };

function recordEvents(page: Page) {
  const sent: Sent[] = [];
  const statuses: number[] = [];
  let requests = 0;
  const anonIds = new Set<string>();
  page.on("request", (req) => {
    if (!req.url().endsWith("/api/events") || req.method() !== "POST") return;
    requests++;
    anonIds.add(req.headers()["x-scoreup-anon"]);
    for (const e of (req.postDataJSON() as { events: Sent[] }).events) sent.push(e);
  });
  page.on("response", (res) => {
    if (res.url().endsWith("/api/events")) statuses.push(res.status());
  });
  const names = () => sent.map((e) => e.name);
  /** True once every request so far has answered, and all with 202. */
  const allStored = () => requests > 0 && statuses.length === requests && statuses.every((s) => s === 202);
  return { sent, statuses, anonIds, names, allStored };
}

test("activation: landing, persona and calculator events are stored", async ({ page }) => {
  const rec = recordEvents(page);
  await gotoHydrated(page, "/");
  await page.getByTestId("persona-card").filter({ hasText: "Ananya" }).click();
  await expect(page).toHaveURL(/\/dashboard$/, NAV);
  await expect.poll(rec.names, { timeout: NET }).toEqual(["landing_viewed", "persona_selected", "calculator_viewed"]);
  expect(rec.sent[1]).toMatchObject({ persona: "P2", flow: "activation", step: 2 });
  expect(rec.sent[2].props).toEqual({ gapRupees: 378000 }); // ₹3,78,490 (8.65% → 8.15%) rounded to the nearest ₹1,000
  // One or more batches, depending on timing; every one is stored.
  await expect.poll(rec.allStored, { timeout: NET }).toBe(true);
  expect(rec.anonIds.size).toBe(1);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("scoreup:v1")!).state.anonId);
  expect([...rec.anonIds]).toEqual([stored]);
});

test("assumption_changed goes once per field while the sheet is open, not per keystroke", async ({ page }) => {
  await seedPersona(page, "P2");
  const rec = recordEvents(page);
  await page.goto("/dashboard#assumptions");
  const loan = page.getByLabel("Loan amount (₹)");
  await loan.fill("");
  await loan.pressSequentially("4500000"); // seven keystrokes, one event
  await page.getByLabel("Years left").fill("15");
  await expect
    .poll(() => rec.sent.filter((e) => e.name === "assumption_changed").map((e) => e.props.field), { timeout: NET })
    .toEqual(["loanAmount", "tenureYears"]);
  await expect.poll(rec.allStored, { timeout: NET }).toBe(true);
});

test("review flow stores sure_review_requested and the switch events", async ({ page }) => {
  await seedPersona(page, "P2", { score: 752 });
  const rec = recordEvents(page);
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Let Sure review my rate" }).click();
  await page.getByRole("button", { name: "Request review" }).click();
  await expect(page.getByTestId("request-received")).toBeVisible();
  await page.getByRole("button", { name: "Explore a switch with Sure" }).click();

  const review = ["reprice_nudge_shown", "sure_review_started", "loan_details_confirmed", "sure_review_requested"];
  const sw = ["switch_offer_shown", "sure_switch_requested"];
  await expect
    .poll(() => rec.names().filter((n) => [...review, ...sw].includes(n)), { timeout: NET })
    .toEqual([...review, ...sw]);
  const by = (n: string) => rec.sent.find((e) => e.name === n)!;
  expect(by("reprice_nudge_shown").props).toEqual({ fromBand: "700-749", toBand: "750-799", savingRupees: 378000 });
  expect(by("loan_details_confirmed").props).toEqual({ edited: false });
  expect(by("sure_review_requested")).toMatchObject({ flow: "review", step: 4, persona: "P2", props: { savingRupees: 378000 } });
  expect(by("switch_offer_shown").props).toEqual({ savingRupees: 491000 }); // ₹4,90,802 (8.65% → 8.00%) rounded
  await expect.poll(rec.allStored, { timeout: NET }).toBe(true);
});

test("step 1 edits are reported as edited: true", async ({ page }) => {
  await seedPersona(page, "P2", { score: 752 });
  const rec = recordEvents(page);
  await page.goto("/review/details");
  await page.getByRole("button", { name: "Edit details" }).click();
  await page.getByLabel("Current rate (%)").fill("8.1");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Request review" }).click();
  await expect(page.getByTestId("request-received")).toBeVisible();
  await expect.poll(() => rec.sent.find((e) => e.name === "loan_details_confirmed")?.props, { timeout: NET }).toEqual({ edited: true });
});

test("Back to step 1 and a second tap do not send the request events again", async ({ page }) => {
  await seedPersona(page, "P2", { score: 752 });
  const rec = recordEvents(page);
  await page.goto("/review/details");
  const request = page.getByRole("button", { name: "Request review" });
  await request.dblclick();
  await expect(page.getByTestId("request-received")).toBeVisible();
  await page.goBack();
  await page.getByRole("button", { name: "Request review" }).click();
  await expect(page.getByTestId("request-received")).toBeVisible();
  await expect.poll(rec.allStored, { timeout: NET }).toBe(true);
  expect(rec.names().filter((n) => n === "sure_review_requested")).toHaveLength(1);
});

test("a failing events API never shows anything to the user and is retried once", async ({ page }) => {
  // Timing decides whether the events go in one batch or more; each batch is sent once
  // and retried exactly once.
  const attemptsPerBatch = new Map<string, number>();
  await page.route("**/api/events", (route) => {
    const body = route.request().postData() ?? "";
    attemptsPerBatch.set(body, (attemptsPerBatch.get(body) ?? 0) + 1);
    return route.fulfill({ status: 503, body: "{}" });
  });
  const counts = () => [...attemptsPerBatch.values()];
  const sentNames = () => [...attemptsPerBatch.keys()].flatMap((k) => (JSON.parse(k) as { events: Sent[] }).events.map((e) => e.name));
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await gotoHydrated(page, "/");
  await page.getByTestId("persona-card").filter({ hasText: "Ananya" }).click();
  await expect(page.getByTestId("score")).toBeVisible();
  await expect.poll(sentNames, { timeout: NET }).toEqual(["landing_viewed", "persona_selected", "calculator_viewed"]);
  await expect.poll(() => counts().every((n) => n === 2), { timeout: NET }).toBe(true); // retry 3 s after a failure
  await page.waitForTimeout(4000);
  expect(counts().every((n) => n === 2)).toBe(true); // and no third try
  expect(errors).toEqual([]);
  await expect(page.getByText(/error|failed|503/i)).toHaveCount(0);
});
