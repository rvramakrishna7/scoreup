import { expect, test, type Page } from "@playwright/test";
import { NAV } from "./nav";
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
  await expect(page.getByTestId("report-errors-note")).toHaveText("Errors like these can lower a score until the bureau corrects them.");
});

test("P3: Not mine opens step 2 with that issue chosen; Confirm issue sends the event", async ({ page }) => {
  const events = recordEvents(page);
  await seedPersona(page, "P3");
  await page.goto("/report");
  await page.getByTestId("report-item-flagged").nth(0).getByRole("button", { name: "Not mine" }).click();
  await expect(page).toHaveURL(/\/report\/issue\?item=p3-pl&mark=not-mine$/, NAV);
  // D-046: the step-1 tap does not send dispute_item_flagged; Confirm issue does.
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect.poll(events, { timeout: 15_000 }).toContain('"dispute_started"');
  expect(events()).not.toContain('"dispute_item_flagged"');
  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await expect(page.getByRole("heading", { name: "What is wrong with Personal loan · Example Finance (mock)?" })).toBeVisible();
  await expect(page.getByLabel("It is not mine")).toBeChecked();
  await expect(page.getByRole("heading", { name: "What bureaus often ask for" })).toBeVisible();
  // C-316 to C-319 are [VERIFY] until T-021, so the fallback shows (COPY.md).
  await expect(page.getByText("Ask the bureau what proof it needs.")).toBeVisible();

  await page.getByLabel("It appears twice").check();
  await page.getByRole("button", { name: "Confirm issue" }).click();
  await expect(page).toHaveURL(/\/report\/help\?item=p3-pl&issue=duplicate$/, NAV);
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect.poll(events, { timeout: 15_000 }).toContain('"dispute_item_flagged"');
  expect(events()).toContain('"issue":"duplicate"');
  expect(events().split('"dispute_item_flagged"').length - 1).toBe(1);
});

test("Wrong status preselects the status issue", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/report");
  await page.getByTestId("report-item-flagged").nth(1).getByRole("button", { name: "Wrong status" }).click();
  await expect(page.getByLabel("The status is wrong (for example, closed shown as open)")).toBeChecked();
});

for (const id of ["P1", "P2"] as const) {
  test(`${id}: no issues found, with a link back to the plan, and no dispute started`, async ({ page }) => {
    const events = recordEvents(page);
    await seedPersona(page, id);
    await page.goto("/report");
    await expect(page.getByText("No issues found in this mock report.")).toBeVisible();
    await expect(page.getByTestId("report-errors-note")).toHaveCount(0);
    await expect(page.getByTestId("report-item-flagged")).toHaveCount(0);
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await page.waitForTimeout(1_000);
    expect(events()).not.toContain('"dispute_started"');
    await page.getByRole("link", { name: "Back to your plan" }).click();
    await expect(page).toHaveURL(/\/plan$/, NAV);
  });
}

for (const item of ["p3-hl", "nope"]) {
  test(`step 2 with an unflagged or unknown item (${item}) goes back to the report`, async ({ page }) => {
    await seedPersona(page, "P3");
    await page.goto(`/report/issue?item=${item}&mark=not-mine`);
    await expect(page.getByText("That item is not flagged in this mock report.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to the report" })).toBeVisible();
  });
}

test("back to step 1 and the other mark: step 2 shows the new choice", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/report");
  await page.getByTestId("report-item-flagged").nth(0).getByRole("button", { name: "Not mine" }).click();
  await expect(page.getByLabel("It is not mine")).toBeChecked();
  await page.goBack();
  await page.getByTestId("report-item-flagged").nth(0).getByRole("button", { name: "Wrong status" }).click();
  await expect(page.getByLabel("The status is wrong (for example, closed shown as open)")).toBeChecked();
});

test("the issue choices are a group named by the question", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/report/issue?item=p3-pl&mark=not-mine");
  await expect(page.getByRole("group", { name: "What is wrong with Personal loan · Example Finance (mock)?" })).toBeVisible();
});

test("without a borrower the report asks to pick one", async ({ page }) => {
  await page.goto("/report");
  await expect(page.getByRole("heading", { name: "No borrower picked yet" })).toBeVisible();
});

// T-017 (F5 step 3). Text from docs/COPY.md C-401 to C-414.
// Rupee line: 728 + 25 = 753 crosses into 750 to 799. Picking P3 sets the assumptions to his loan
// (₹38L, 15 years = 180 months, current 6.00 + 2.65 = 8.65%). EMI at 8.65% = 37,754.97; at 8.15% = 36,644.60;
// (37,754.97 − 36,644.60) × 180 = 1,110.37 × 180 = 1,99,866.26 → ₹1,99,866.
test("P3: three steps end in Sure dispute help with the estimate, tracker and review path", async ({ page }) => {
  const events = recordEvents(page);
  await seedPersona(page, "P3");
  await page.goto("/report");
  await page.getByTestId("report-item-flagged").nth(0).getByRole("button", { name: "Not mine" }).click();
  await page.getByRole("button", { name: "Confirm issue" }).click();
  await expect(page).toHaveURL(/\/report\/help\?item=p3-pl&issue=not-mine$/, NAV);

  const help = page.getByTestId("dispute-help");
  await expect(page.getByText("Step 3 of 3")).toBeVisible();
  await expect(help.getByRole("heading", { name: "Summary" })).toBeVisible();
  await expect(help).toContainText("Personal loan · Example Finance (mock): It is not mine");
  await expect(help).toContainText("Estimated score after the fix: 753");
  await expect(help.getByText("Estimate", { exact: true })).toBeVisible();
  await expect(help).toContainText("That moves you to the 750 to 799 band: about ₹1,99,866 less interest over the loan (estimate).");
  await expect(help.getByRole("link", { name: "How we calculated this" })).toHaveAttribute("href", "/dashboard#assumptions");
  await expect(help).toContainText("Demo: nothing is sent to Sure.");

  await page.getByRole("button", { name: "Let Sure's team raise and follow up this dispute" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Noted. In the real app, Sure's team would raise this with the bureau and follow it up with you. Demo: nothing was sent to Sure.",
  );
  const tracker = page.getByRole("list", { name: "Dispute status" });
  await expect(tracker.getByRole("listitem")).toHaveText(["Raised", "Under review", "Resolved"]);
  await expect(tracker.locator('[aria-current="step"]')).toHaveText("Raised");
  await expect(page.getByText("Mock status for the demo.")).toBeVisible();
  // C-413, verified in T-021 (RBI/2023-24/72), with its source.
  const rule = page.getByTestId("dispute-rule");
  await expect(rule).toContainText(
    "RBI rules: a credit report complaint should be resolved within 30 days of filing, or you get ₹100 for each day of delay.",
  );
  await expect(rule.getByRole("link", { name: "RBI circular" })).toHaveAttribute(
    "href",
    "https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12554&Mode=0",
  );
  await expect(page.getByRole("link", { name: "Once it is fixed, let Sure review your rate" })).toHaveAttribute("href", "/review/details");

  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect.poll(events, { timeout: 15_000 }).toContain('"sure_dispute_help_requested"');
  const all = events();
  const count = (name: string) => all.split(`"${name}"`).length - 1;
  expect([count("dispute_started"), count("dispute_item_flagged"), count("dispute_issue_confirmed"), count("sure_dispute_help_requested")]).toEqual([1, 1, 1, 1]);
  expect(all).toContain('"scoreGain":25');

  // Stored: a reload keeps the request and does not offer the button again.
  await page.reload();
  await expect(page.getByRole("list", { name: "Dispute status" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Let Sure's team raise and follow up this dispute" })).toHaveCount(0);
});

test("step 3 with an unknown issue goes back to the report", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/report/help?item=p3-pl&issue=bogus");
  await expect(page.getByText("That item is not flagged in this mock report.")).toBeVisible();
});

test("the closed card (wrong status) gets Sure help but no score or rupee estimate (SPEC: +25 only for a wrong loan)", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/report/help?item=p3-oc&issue=wrong-status");
  const help = page.getByTestId("dispute-help");
  await expect(help).toContainText("Old Card · Sample Bank (mock): The status is wrong (for example, closed shown as open)");
  await expect(help).not.toContainText("Estimated score after the fix");
  await expect(help).not.toContainText("less interest");
  await expect(page.getByRole("button", { name: "Let Sure's team raise and follow up this dispute" })).toBeVisible();
});

test("help asked for the wrong loan does not show as asked for the closed card", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/report/help?item=p3-pl&issue=not-mine");
  await page.getByRole("button", { name: "Let Sure's team raise and follow up this dispute" }).click();
  await expect(page.getByRole("list", { name: "Dispute status" })).toBeVisible();
  // Keyboard focus moves into the new status section (the button is gone).
  expect(await page.evaluate(() => document.activeElement?.closest("[data-testid=dispute-status]") !== null)).toBe(true);
  await page.goto("/report/help?item=p3-oc&issue=wrong-status");
  await expect(page.getByTestId("dispute-help")).toBeVisible();
  await expect(page.getByText(/Noted\. In the real app/)).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Dispute status" })).toHaveCount(0);
});

test("an invalid issue sends no dispute_issue_confirmed; a reload after the request sends no second one", async ({ page }) => {
  const events = recordEvents(page);
  await seedPersona(page, "P3");
  await page.goto("/report/help?item=p3-pl&issue=bogus");
  await expect(page.getByText("That item is not flagged in this mock report.")).toBeVisible();
  await page.goto("/report/help?item=p3-pl&issue=not-mine");
  await page.getByRole("button", { name: "Let Sure's team raise and follow up this dispute" }).click();
  // Sent on the tap itself, without a page hide.
  await expect.poll(events, { timeout: 15_000 }).toContain('"sure_dispute_help_requested"');
  await page.reload();
  await expect(page.getByRole("list", { name: "Dispute status" })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await page.waitForTimeout(1_000);
  expect(events().split('"dispute_issue_confirmed"').length - 1).toBe(1);
});
