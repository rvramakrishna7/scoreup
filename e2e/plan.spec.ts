import { expect, test, type Page } from "@playwright/test";
import { STORAGE_KEY } from "../src/lib/store/state";
import { seedPersona } from "./seed";

// T-013 (F4): actions list and utilisation meters. Expected numbers come from the mock
// personas and the 30% target; see src/lib/plan/utilisation.test.ts for the calculations.

const saved = (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).state as { cardSpends: Record<string, number>; actionsDone: string[] }, STORAGE_KEY);

const meter = (page: Page, name: string) => page.getByTestId("card-meter").filter({ hasText: name });

test("without a borrower the plan asks to pick one", async ({ page }) => {
  await page.goto("/plan");
  await expect(page.getByRole("heading", { name: "No borrower picked yet" })).toBeVisible();
});

test("P2: three actions ranked by impact, meters at 40% with the amount to pay", async ({ page }) => {
  await seedPersona(page, "P2");
  await page.goto("/plan");
  await expect(page.getByTestId("plan-action")).toHaveCount(3);
  await expect(page.getByTestId("action-title")).toHaveText([
    "Pay ₹50,000 towards your cards", // 30,000 + 20,000
    "Pay this month's dues on time",
    "Set due date reminders",
  ]);
  await expect(page.getByTestId("action-impact").nth(0)).toHaveText("Estimated +12 points at the next update (simulation)");
  await expect(page.getByTestId("action-impact").nth(1)).toHaveText("Estimated +5 points at the next update (simulation)");

  const a = meter(page, "Card A");
  await expect(a).toContainText("40% used"); // 1,20,000 of 3,00,000
  await expect(a).toContainText("Pay ₹30,000 to reach 30%");
  await expect(meter(page, "Card B")).toContainText("Pay ₹20,000 to reach 30%");
  await expect(page.getByText("30% is common guidance, not a rule.")).toBeVisible();
});

test("editing card spends updates meters and actions, and survives a reload", async ({ page }) => {
  await seedPersona(page, "P2");
  await page.goto("/plan");
  const a = meter(page, "Card A");
  const input = a.getByLabel("Current spend on Card A");
  await input.fill("90,000");
  await input.press("Enter"); // keyboard save; Safari does not focus buttons on click
  await expect(a).toContainText("30% used"); // 90,000 of 3,00,000
  // Focus stays in the field: the meter is updated, not rebuilt.
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("90000");
  await expect(a).toContainText("At or under 30%");
  // Card B still needs 20,000.
  await expect(page.getByTestId("action-title").first()).toHaveText("Pay ₹20,000 towards your cards");

  const b = meter(page, "Card B");
  await b.getByLabel("Current spend on Card B").fill("60000");
  await b.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("action-title")).toHaveText(["Pay this month's dues on time", "Set due date reminders"]);

  expect((await saved(page)).cardSpends).toEqual({ "p2-c1": 90_000, "p2-c2": 60_000 });
  await page.reload();
  await expect(meter(page, "Card A")).toContainText("30% used");
});

test("a bad spend shows an error and changes nothing", async ({ page }) => {
  await seedPersona(page, "P2");
  await page.goto("/plan");
  const a = meter(page, "Card A");
  for (const bad of ["abc", "-5", "1.5", "1,2,3"]) {
    await a.getByLabel("Current spend on Card A").fill(bad);
    // Typing clears the last error, so each Save below must show it again.
    await expect(a.getByRole("alert")).toHaveCount(0);
    await a.getByRole("button", { name: "Save" }).click();
    await expect(a.getByRole("alert")).toHaveText("Enter whole rupees, for example 45000.");
  }
  await a.getByLabel("Current spend on Card A").fill("100000001");
  await a.getByRole("button", { name: "Save" }).click();
  await expect(a.getByRole("alert")).toHaveText("Enter ₹10 crore or less.");
  await expect(a).toContainText("40% used");
  expect((await saved(page)).cardSpends).toEqual({});
});

test("P3: the report check comes first and is not marked done here", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/plan");
  const first = page.getByTestId("plan-action").first();
  await expect(first.getByTestId("action-title")).toHaveText("Check your credit report for errors");
  await expect(first.getByTestId("action-impact")).toHaveText("Estimated +25 points once the wrong loan is removed (simulation)");
  await expect(first.getByRole("button")).toHaveCount(0);
});

test("marking paid on time raises the saved streak once, and undo takes it back", async ({ page }) => {
  await seedPersona(page, "P2");
  await page.goto("/plan");
  const paid = page.getByTestId("plan-action").nth(1);
  await paid.getByRole("button", { name: "Mark as done" }).click();
  await paid.getByRole("button", { name: "Done. Undo" }).click();
  await paid.getByRole("button", { name: "Mark as done" }).click();
  const s = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).state, STORAGE_KEY);
  expect(s.streakMonths).toBe(1); // +1 month, not +2
  expect(s.actionsDone).toEqual(["paid-on-time"]);
});

test("marking an action done is saved and sends action_completed once", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/events")) sent.push(r.postData()!);
  });
  await seedPersona(page, "P2");
  await page.goto("/plan");
  const first = page.getByTestId("plan-action").first();
  await first.getByRole("button", { name: "Mark as done" }).click();
  await expect(first.getByRole("button", { name: "Done. Undo" })).toBeVisible();
  // Undo and mark again: still one action_completed for this action.
  await first.getByRole("button", { name: "Done. Undo" }).click();
  await first.getByRole("button", { name: "Mark as done" }).click();
  expect((await saved(page)).actionsDone).toEqual(["reduce-utilisation"]);
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect
    .poll(() => sent.join("\n").match(/"action_completed"/g)?.length ?? 0, { timeout: 15_000 })
    .toBe(1);
  expect(sent.join("\n")).toContain('"actionId":"reduce-utilisation"');
  expect(sent.join("\n")).toContain('"plan_viewed"');
  await page.reload();
  await expect(page.getByTestId("plan-action").first().getByRole("button", { name: "Done. Undo" })).toBeVisible();
});
