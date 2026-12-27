import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { featuredDecisions, parseDecisions } from "../src/lib/decisions";
import { seedPersona } from "./seed";

// T-018 (PRD F9). Text from docs/COPY.md C-501 to C-512.

const SECTIONS = ["Problem", "User", "Key decisions", "What we cut and why", "Metrics", "Next steps"];
const decisionsMd = readFileSync(path.join(process.cwd(), "docs/DECISIONS.md"), "utf8");
const decisions = parseDecisions(decisionsMd);
// Counts come from the database; under parallel workers a read can take longer than 5 s.

test("sections in order, each reachable from the contents list", async ({ page }) => {
  await page.goto("/case-study");
  await expect(page.getByRole("heading", { level: 1, name: "Case study" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(SECTIONS);
  const toc = page.getByRole("navigation", { name: "On this page" });
  await expect(page.getByRole("main").locator("code").first()).toBeVisible(); // backticks shown as code
  expect(await page.getByRole("main").innerText()).not.toContain("`");
  await expect(toc.getByRole("link")).toHaveText(SECTIONS);
  for (const name of SECTIONS) {
    const href = await toc.getByRole("link", { name, exact: true }).getAttribute("href");
    expect(await page.locator(href!).getByRole("heading", { level: 2 }).first().innerText()).toBe(name);
  }
  await toc.getByRole("link", { name: "Metrics" }).click();
  await expect(page).toHaveURL(/#metrics$/);
  await expect(page.getByRole("heading", { level: 2, name: "Metrics" })).toBeInViewport();
});

// T-026 (D-063): the featured decisions, in the order of the "Featured" line, each with its
// reason, and a link to the full log on the release branch (what production runs).
test("key decisions are the featured entries of docs/DECISIONS.md, with a link to the full log", async ({ page }) => {
  await page.goto("/case-study");
  // Which ids are featured is checked in src/lib/decisions.test.ts; here, the page shows them.
  const featured = featuredDecisions(decisionsMd, decisions);
  // The log count in the link is checked against the file's rows, not only the parser.
  expect(decisions.length).toBe(decisionsMd.split(/\r?\n/).filter((l) => /^D-\d{3} \| /.test(l)).length);
  const section = page.locator("#decisions");
  await expect(section).toContainText("Eight decisions that shaped ScoreUp, each with its reason.");
  const items = page.getByTestId("decision");
  await expect(items).toHaveCount(featured.length);
  for (const [i, d] of featured.entries()) {
    await expect(items.nth(i)).toContainText(d.id);
    // `code` in the log is shown as code, without the backticks.
    await expect(items.nth(i)).toContainText(d.decision.replaceAll("`", ""));
    await expect(items.nth(i)).toContainText(d.why.replaceAll("`", ""));
  }
  const log = section.getByRole("link", { name: `Full decision log on GitHub (${decisions.length} decisions)` });
  await expect(log).toHaveAttribute("href", "https://github.com/rvramakrishna7/scoreup/blob/release/docs/DECISIONS.md");
});

test("problem, user, cuts and next steps use the approved text", async ({ page }) => {
  await page.goto("/case-study");
  await expect(page.locator("#problem")).toContainText("A home loan rate is the RBI repo rate plus a spread");
  await expect(page.locator("#user")).toContainText("Farhan (728, an error on his report)");
  await expect(page.locator("#cut")).toContainText("bureau pulls, KYC, OTP and login");
  await expect(page.locator("#next")).toContainText("a lawyer's check of the DPDP Act before any real launch");
  await expect(page.locator("#next")).toContainText("one combined funnel request for all flows, to cut reads at higher traffic");
  // The budget passed on production (T-025, 2026-12-27), so it is no longer a next step (owner, D-063 11a).
  await expect(page.locator("#next")).not.toContainText("Lighthouse");
  await expect(page.getByText("Demo for Sure").first()).toBeVisible();
});

const keyCount = async (page: Page) => Number(await page.getByTestId("key-conversion").innerText());

test("metrics lead with sure_review_requested and count my request (live, aggregate)", async ({ page }) => {
  await page.goto("/case-study");
  const metrics = page.locator("#metrics");
  await expect(page.getByTestId("case-study-metrics")).toBeVisible();
  await expect(metrics).toContainText("The key conversion is sure_review_requested");
  await expect(metrics).toContainText("Live counts, last 30 days, anonymous events only.");
  await expect(metrics.getByRole("link", { name: "See the funnel" })).toHaveAttribute("href", "/funnel");
  await expect(metrics.getByTestId("metric")).toHaveCount(4);
  await expect(metrics.getByTestId("metric").nth(2)).toContainText("Streak length stays in each browser, so it is not counted here.");
  await expect(metrics).toContainText("% of users shown the reprice nudge who reach sure_review_requested.");
  const before = await keyCount(page);

  // One review request in a fresh session (other workers can only add more).
  const stored = page.waitForResponse((r) => r.url().endsWith("/api/events") && r.request().postData()!.includes('"sure_review_requested"'));
  await seedPersona(page, "P2", { score: 752 });
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Let Sure review my rate" }).click();
  await page.getByRole("button", { name: "Request review" }).click();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  expect((await stored).status()).toBe(202);

  await page.goto("/case-study");
  await expect(page.getByTestId("key-conversion")).toBeVisible();
  // Other workers share the database, so the page total can only be checked as "at least one more".
  expect(await keyCount(page)).toBeGreaterThanOrEqual(before + 1);
  // This session's own request is counted at the last review step (same query as the page).
  const anon = await page.evaluate(() => JSON.parse(localStorage.getItem("scoreup:v1")!).state.anonId as string);
  const mine = await page.request.get("/api/funnel?flow=review&mine=1", { headers: { "x-scoreup-anon": anon } });
  const steps = ((await mine.json()) as { steps: { name: string; users: number }[] }).steps;
  expect(steps.find((s) => s.name === "sure_review_requested")!.users).toBe(1);
});

test("the footer and /funnel link to the case study", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Case study" }).click();
  await expect(page).toHaveURL(/\/case-study$/);
  await page.goto("/funnel");
  await page.getByRole("main").getByRole("link", { name: "Case study" }).click();
  await expect(page).toHaveURL(/\/case-study$/);
});
