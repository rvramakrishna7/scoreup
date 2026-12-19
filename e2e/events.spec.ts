import { expect, test, type Page } from "@playwright/test";
import { seedPersona } from "./seed";

// T-009: the pages send catalog events to POST /api/events, and the server stores them
// (202 means stored). The e2e server runs with DATABASE_URL=pglite://memory.

type Sent = { name: string; props: Record<string, unknown>; persona: string | null; flow: string | null; step: number | null };

function recordEvents(page: Page) {
  const sent: Sent[] = [];
  const statuses: number[] = [];
  const anonIds = new Set<string>();
  page.on("request", (req) => {
    if (!req.url().endsWith("/api/events") || req.method() !== "POST") return;
    anonIds.add(req.headers()["x-scoreup-anon"]);
    for (const e of (req.postDataJSON() as { events: Sent[] }).events) sent.push(e);
  });
  page.on("response", (res) => {
    if (res.url().endsWith("/api/events")) statuses.push(res.status());
  });
  const names = () => sent.map((e) => e.name);
  return { sent, statuses, anonIds, names };
}

test("activation: landing, persona and calculator events are stored", async ({ page }) => {
  const rec = recordEvents(page);
  await page.goto("/");
  await page.getByTestId("persona-card").filter({ hasText: "Ananya" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect.poll(rec.names, { timeout: 10_000 }).toEqual(["landing_viewed", "persona_selected", "calculator_viewed"]);
  expect(rec.sent[1]).toMatchObject({ persona: "P2", flow: "activation", step: 2 });
  expect(rec.sent[2].props).toEqual({ gapRupees: 369000 }); // ₹3,68,852 (7.9% → 7.4%) rounded
  // One or more batches, depending on timing; every one is stored.
  await expect.poll(() => rec.statuses.length > 0 && rec.statuses.every((s) => s === 202), { timeout: 10_000 }).toBe(true);
  expect(rec.anonIds.size).toBe(1);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("scoreup:v1")!).state.anonId);
  expect([...rec.anonIds]).toEqual([stored]);
});

test("assumption_changed goes once per field while the sheet is open, not per keystroke", async ({ page }) => {
  await seedPersona(page, "P2");
  const rec = recordEvents(page);
  await page.goto("/dashboard#assumptions");
  const loan = page.getByLabel("Loan amount (₹)");
  await loan.fill("4000000");
  await loan.fill("4500000");
  await page.getByLabel("Years left").fill("15");
  await expect
    .poll(() => rec.sent.filter((e) => e.name === "assumption_changed").map((e) => e.props.field), { timeout: 10_000 })
    .toEqual(["loanAmount", "tenureYears"]);
  await expect.poll(() => rec.statuses.every((s) => s === 202) && rec.statuses.length > 0).toBe(true);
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
    .poll(() => rec.names().filter((n) => [...review, ...sw].includes(n)), { timeout: 10_000 })
    .toEqual([...review, ...sw]);
  const by = (n: string) => rec.sent.find((e) => e.name === n)!;
  expect(by("reprice_nudge_shown").props).toEqual({ fromBand: "700-749", toBand: "750-799", savingRupees: 369000 });
  expect(by("loan_details_confirmed").props).toEqual({ edited: false });
  expect(by("sure_review_requested")).toMatchObject({ flow: "review", step: 4, persona: "P2", props: { savingRupees: 369000 } });
  expect(by("switch_offer_shown").props).toEqual({ savingRupees: 478000 });
  await expect.poll(() => rec.statuses.length > 0 && rec.statuses.every((s) => s === 202), { timeout: 10_000 }).toBe(true);
});

test("a failing events API never shows anything to the user", async ({ page }) => {
  await page.route("**/api/events", (route) => route.fulfill({ status: 503, body: "{}" }));
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByTestId("persona-card").filter({ hasText: "Ananya" }).click();
  await expect(page.getByTestId("score")).toBeVisible();
  await page.waitForTimeout(2500);
  expect(errors).toEqual([]);
  await expect(page.getByText(/error|failed|503/i)).toHaveCount(0);
});
