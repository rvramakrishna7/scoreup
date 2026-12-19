import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { STORAGE_KEY } from "../src/lib/store/state";
import { seedPersona } from "./seed";

// T-014 + T-015 (F4): due dates with .ics, streak, next update estimate, "Simulate next
// update" and the Sure alert. Fixed clock: 2026-12-19 12:00 IST (06:30 UTC).
const NOW = new Date("2026-12-19T06:30:00Z");

const recordEvents = (page: Page) => {
  const bodies: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/events")) bodies.push(r.postData()!);
  });
  return () => bodies.join("\n");
};

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(NOW);
});

test("P2 due dates: soonest first, days left, and an .ics download", async ({ page }) => {
  await seedPersona(page, "P2");
  await page.goto("/plan");
  const items = page.getByTestId("due-item");
  // 25 Dec: 25 - 19 = 6 days; EMI 5 Jan: 12 + 5 = 17; Card A 12 Jan: 12 + 12 = 24.
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText("Card B · due 25 Dec");
  await expect(items.nth(0)).toContainText("6 days left");
  await expect(items.nth(1)).toContainText("Home loan EMI · Sample Housing Finance (mock) · due 5 Jan");
  await expect(items.nth(1)).toContainText("17 days left");
  await expect(items.nth(2)).toContainText("24 days left");
  await expect(page.getByText("Mock due dates.")).toBeVisible();

  const download = page.waitForEvent("download");
  await items.nth(0).getByRole("button", { name: "Add to calendar" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("scoreup-card-b-2026-12-25.ics");
  const ics = await readFile((await file.path())!, "utf8");
  expect(ics).toContain("BEGIN:VEVENT");
  expect(ics).toContain("DTSTART;VALUE=DATE:20261225");
  expect(ics).toContain("SUMMARY:Pay Card B (ScoreUp reminder)");
});

test("P2 streak 6 months, next update ~2 Jan; marking paid on time makes 7", async ({ page }) => {
  await seedPersona(page, "P2");
  await page.goto("/plan");
  const streak = page.getByTestId("streak");
  await expect(streak).toContainText("6 months");
  await expect(streak).toContainText("6 of 12 months to the next milestone");
  // 19 Dec + 14 days = 2 Jan.
  await expect(page.getByTestId("next-update")).toContainText("~2 Jan · estimate");
  await page.getByTestId("plan-action").nth(1).getByRole("button", { name: "Mark as done" }).click();
  await expect(streak).toContainText("7 months");
  await expect(streak).toContainText("This month is marked as paid on time.");
});

test("P1 streak message is neutral after a late payment", async ({ page }) => {
  await seedPersona(page, "P1");
  await page.goto("/plan");
  // History on, on, on, late, on, on: streak 2, late 3 months ago.
  await expect(page.getByTestId("streak")).toContainText("2 months");
  await expect(page.getByTestId("streak")).toContainText(
    "Your streak restarted after a late payment 3 months ago. Every on-time month from now counts.",
  );
});

test("alert on, then a simulated update crosses 750: the alert fires and the nudge shows", async ({ page }) => {
  const events = recordEvents(page);
  await seedPersona(page, "P2");
  await page.goto("/plan");

  const alert = page.getByTestId("alert-card");
  await expect(alert).toContainText("Sure will tell you when you cross 750");
  await expect(alert).toContainText("You are 15 points from the 750 to 799 band."); // 750 - 735
  await expect(alert).toContainText("Demo: nothing is sent to Sure.");
  await alert.getByRole("button", { name: "Turn on the Sure alert" }).click();
  await expect(alert).toContainText("Alert on. In the real app, Sure would tell you when you cross 750. Demo: nothing was sent to Sure.");

  await page.getByTestId("plan-action").nth(0).getByRole("button", { name: "Mark as done" }).click(); // pay-down
  await page.getByTestId("plan-action").nth(1).getByRole("button", { name: "Mark as done" }).click(); // paid on time
  await page.getByRole("button", { name: "Simulate next update" }).click();

  const result = page.getByTestId("sim-result");
  await expect(result).toContainText("Simulated score: 752 (▲ 17)"); // 735 + 12 + 5
  await expect(result).toContainText("Cards at or under 30%: +12");
  await expect(result).toContainText("Paid on time: +5");
  await expect(result).toContainText("New band: 750 to 799");
  await expect(page.getByTestId("nudge-alert")).toHaveText("Your Sure alert fired: you crossed into 750 to 799.");
  await expect(page.getByRole("link", { name: /Let Sure review my rate/ })).toBeVisible();

  const s = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).state, STORAGE_KEY);
  // The alert fired, so it is off now (it cannot fire again for another band by itself).
  expect([s.score, s.cycle, s.alertEnabled, s.actionsDone]).toEqual([752, 1, false, []]);
  expect(s.cardSpends).toEqual({ "p2-c1": 90_000, "p2-c2": 60_000 });

  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect.poll(events, { timeout: 15_000 }).toContain('"score_update_simulated"');
  const all = events();
  const count = (name: string) => all.split(`"${name}"`).length - 1;
  // One view, one tap, one simulate: exactly one of each.
  expect(count("sure_alert_offered")).toBe(1);
  expect(count("sure_alert_enabled")).toBe(1);
  expect(count("score_update_simulated")).toBe(1);
  expect(all).toContain('"delta":17');
  expect(all).toContain('"bandCrossed":true');
});

test("crossing without the alert: the nudge shows but says nothing about an alert", async ({ page }) => {
  await seedPersona(page, "P2");
  await page.goto("/plan");
  await page.getByTestId("plan-action").nth(0).getByRole("button", { name: "Mark as done" }).click();
  await page.getByTestId("plan-action").nth(1).getByRole("button", { name: "Mark as done" }).click();
  await page.getByRole("button", { name: "Simulate next update" }).click();
  await expect(page.getByRole("link", { name: /Let Sure review my rate/ })).toBeVisible();
  await expect(page.getByTestId("nudge-alert")).toHaveCount(0);
});

test("after a simulated band cross the plan has no horizontal scroll at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await seedPersona(page, "P2", { alertEnabled: true });
  await page.goto("/plan");
  await page.getByTestId("plan-action").nth(0).getByRole("button", { name: "Mark as done" }).click();
  await page.getByTestId("plan-action").nth(1).getByRole("button", { name: "Mark as done" }).click();
  await page.getByRole("button", { name: "Simulate next update" }).click();
  await expect(page.getByTestId("nudge-alert")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test("a simulated update with nothing done says so and keeps the score", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/plan");
  await page.getByRole("button", { name: "Simulate next update" }).click();
  await expect(page.getByTestId("sim-result")).toContainText("Simulated score: 728 (▲ 0)");
  await expect(page.getByTestId("sim-result")).toContainText(
    "No actions marked done this cycle, so the simulated score did not change.",
  );
});
