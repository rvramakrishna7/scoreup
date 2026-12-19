import { expect, test, type Page } from "@playwright/test";
import { seedPersona } from "./seed";

// T-016 (F5 steps 1 and 2). Text from docs/COPY.md (C-301 to C-320).

const recordEvents = (page: Page) => {
  const bodies: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/events")) bodies.push(r.postData()!);
  });
  return () => bodies.join("\n");
};

test("P3: step 1 flags the wrong loan and the closed card with reasons", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/report");
  await expect(page.getByRole("heading", { name: "Your mock credit report" })).toBeVisible();
  await expect(page.getByText("Step 1 of 3")).toBeVisible();
  await expect(page.getByText("Mock report items. ScoreUp never pulls a real report and does not file anything with a bureau.")).toBeVisible();
  const flagged = page.getByTestId("report-item-flagged");
  await expect(flagged).toHaveCount(2);
  await expect(flagged.nth(0)).toContainText("Personal loan · Example Finance (mock)");
  await expect(flagged.nth(0)).toContainText("Looks wrong: you have no loan with this lender in your records.");
  await expect(flagged.nth(1)).toContainText("Looks wrong: you closed this card in Mar 2025, but it shows as open.");
});

test("P3: Not mine opens step 2 with that issue chosen; Confirm issue sends the event", async ({ page }) => {
  const events = recordEvents(page);
  await seedPersona(page, "P3");
  await page.goto("/report");
  await page.getByTestId("report-item-flagged").nth(0).getByRole("button", { name: "Not mine" }).click();
  await expect(page).toHaveURL(/\/report\/issue\?item=p3-pl&mark=not-mine$/);
  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await expect(page.getByRole("heading", { name: "What is wrong with Personal loan · Example Finance (mock)?" })).toBeVisible();
  await expect(page.getByLabel("It is not mine")).toBeChecked();
  await expect(page.getByRole("heading", { name: "What bureaus often ask for" })).toBeVisible();
  // C-316 to C-319 are [VERIFY] until T-021, so the fallback shows (COPY.md).
  await expect(page.getByText("Ask the bureau what proof it needs.")).toBeVisible();

  await page.getByLabel("It appears twice").check();
  await page.getByRole("button", { name: "Confirm issue" }).click();
  await expect(page).toHaveURL(/\/report\/help\?item=p3-pl&issue=duplicate$/);
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect.poll(events, { timeout: 15_000 }).toContain('"dispute_item_flagged"');
  expect(events()).toContain('"issue":"duplicate"');
  expect(events()).toContain('"dispute_started"');
});

test("Wrong status preselects the status issue", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/report");
  await page.getByTestId("report-item-flagged").nth(1).getByRole("button", { name: "Wrong status" }).click();
  await expect(page.getByLabel("The status is wrong (for example, closed shown as open)")).toBeChecked();
});

for (const id of ["P1", "P2"] as const) {
  test(`${id}: no issues found, with a link back to the plan`, async ({ page }) => {
    await seedPersona(page, id);
    await page.goto("/report");
    await expect(page.getByText("No issues found in this mock report.")).toBeVisible();
    await expect(page.getByTestId("report-item-flagged")).toHaveCount(0);
    await page.getByRole("link", { name: "Back to your plan" }).click();
    await expect(page).toHaveURL(/\/plan$/);
  });
}

test("step 2 with an unknown or unflagged item goes back to the report", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/report/issue?item=p3-hl&mark=not-mine");
  await expect(page.getByText("That item is not flagged in this mock report.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to the report" })).toBeVisible();
});

test("without a borrower the report asks to pick one", async ({ page }) => {
  await page.goto("/report");
  await expect(page.getByRole("heading", { name: "No borrower picked yet" })).toBeVisible();
});
