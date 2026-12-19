import { expect, test, type Page } from "@playwright/test";
import { routes } from "./routes";
import { seedPersona } from "./seed";

// T-020 (PRD F8). Generic checks over every route, in the states where rupee numbers and Sure
// actions appear: (1) every rupee number sits next to a link to its assumptions; (2) every
// screen with a Sure action button says "Demo: nothing is sent to Sure.".

/** Rupee amounts on the page with no assumptions link in their closest block. */
async function rupeesWithoutAssumptions(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const missing: string[] = [];
    const walker = document.createTreeWalker(document.querySelector("main") ?? document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent ?? "";
      if (!/₹\s?[\d,.]+/.test(text)) continue;
      const el = n.parentElement!;
      // The assumption values themselves, and quoted records (the decisions log).
      if (el.closest("[data-assumption-value], [data-quoted-record]")) continue;
      // Mock data (cards, the mock report): labelled by a visible note that says "Mock".
      const mock = el.closest<HTMLElement>("[data-mock-data]");
      if (mock && /Mock/.test(document.getElementById(mock.dataset.mockData!)?.textContent ?? "")) continue;
      const block = el.closest("section, article, li, form, [data-rupee-block]") ?? document.body;
      const linked = [...block.querySelectorAll("a, button")].some(
        (a) => (a.getAttribute("href") ?? "").includes("assumptions") || (a.getAttribute("aria-controls") ?? "") === "assumptions",
      );
      if (!linked) missing.push(text.trim().slice(0, 80));
    }
    return missing;
  });
}

const SURE_ACTION = /Let Sure|Request review|Turn on the Sure alert|Explore a switch with Sure|Sure's team/;

async function checkPage(page: Page) {
  await page.waitForSelector("html[data-hydrated='true']");
  // Demo chip and footer on every page; no field asks for PAN, phone, Aadhaar or a name.
  await expect(page.getByRole("banner").getByText("Demo for Sure", { exact: true })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toContainText("Demo for Sure · not an official Sure product");
  const fields = await page.locator("input, textarea, select").evaluateAll((els) =>
    els.map((e) => [e.getAttribute("name"), e.getAttribute("autocomplete"), e.id, (e as HTMLInputElement).labels?.[0]?.textContent].join(" ")),
  );
  for (const f of fields) expect(f).not.toMatch(/\b(pan|phone|mobile|tel|aadhaar|name|email)\b/i);
  expect(await rupeesWithoutAssumptions(page), page.url()).toEqual([]);
  const sureButtons = await page.getByRole("button", { name: SURE_ACTION }).count();
  if (sureButtons > 0) await expect(page.getByText("Demo: nothing is sent to Sure.").first()).toBeVisible();
}

for (const route of routes) {
  test(`${route.path}: rupee numbers link to assumptions; Sure actions say nothing is sent`, async ({ page }) => {
    if (route.persona) await seedPersona(page, route.persona, route.state);
    await page.goto(route.path);
    if (route.ready) await expect(page.getByTestId(route.ready)).toBeVisible({ timeout: 15_000 });
    await checkPage(page);
  });
}

test("after a band cross: dashboard, review and switch screens", async ({ page }) => {
  await seedPersona(page, "P2", { score: 752 });
  for (const path of ["/dashboard", "/review/details", "/review/sent"]) {
    await page.goto(path);
    await checkPage(page);
  }
});

test("after asking: every Sure action screen says nothing was sent", async ({ page }) => {
  await seedPersona(page, "P2", { score: 752, reviewRequested: true });
  await page.goto("/review/sent");
  await expect(page.getByText("Demo: nothing was sent to Sure.").first()).toBeVisible();
  await page.getByRole("button", { name: "Explore a switch with Sure" }).click();
  await expect(page.getByText(/Demo: nothing was sent to Sure\./).first()).toBeVisible();
  await checkPage(page);
});

test("plan after a simulated update: the nudge's rupee numbers link to assumptions", async ({ page }) => {
  await seedPersona(page, "P2", { alertEnabled: true });
  await page.goto("/plan");
  await page.getByTestId("plan-action").nth(0).getByRole("button", { name: "Mark as done" }).click();
  await page.getByTestId("plan-action").nth(1).getByRole("button", { name: "Mark as done" }).click();
  await page.getByRole("button", { name: "Simulate next update" }).click();
  await expect(page.getByTestId("nudge-alert")).toBeVisible();
  await checkPage(page);
});

test("dispute help shows its rupee estimate with the assumptions link and estimate label", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/report/help?item=p3-pl&issue=not-mine");
  await checkPage(page);
  await expect(page.getByTestId("dispute-help").getByText("Estimate", { exact: true })).toBeVisible();
});

test("estimated and simulated values carry their label", async ({ page }) => {
  await seedPersona(page, "P2");
  await page.goto("/");
  await expect(page.getByText(/^Illustrative:/).first()).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText(/^Illustrative: standard EMI formula/)).toBeVisible();
  await expect(page.getByText("Mock score", { exact: true })).toBeVisible();

  await page.goto("/plan");
  await expect(page.getByTestId("next-update")).toContainText("estimate");
  await page.getByTestId("plan-action").nth(0).getByRole("button", { name: "Mark as done" }).click();
  await page.getByTestId("plan-action").nth(1).getByRole("button", { name: "Mark as done" }).click();
  await page.getByRole("button", { name: "Simulate next update" }).click();
  await expect(page.getByTestId("sim-result").getByText("Simulation", { exact: true })).toBeVisible();
  await expect(page.getByText("illustrative", { exact: true }).first()).toBeVisible(); // the nudge's rates

  await page.goto("/dashboard");
  await expect(page.getByText("Simulated", { exact: true })).toBeVisible();
  await page.goto("/review/details");
  await expect(page.getByText("752 (simulated)")).toBeVisible();
  await page.getByRole("button", { name: "Request review" }).click();
  await expect(page.getByText(/· illustrative · before switching fees/)).toBeVisible();
});
