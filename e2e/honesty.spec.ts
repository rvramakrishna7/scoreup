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
      // PRD F8 (v0.7): no link is needed when every assumption is written alongside the number.
      const inline = el.closest<HTMLElement>("[data-assumptions-inline]");
      const stated = inline && document.getElementById(inline.dataset.assumptionsInline!);
      // The stated line must sit in the same block as the number (today: the home promise).
      if (stated && inline!.contains(stated) && stated.checkVisibility() && /%/.test(stated.textContent ?? "") && /years/.test(stated.textContent ?? "")) continue;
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
  // Demo chip and footer on every page; no field asks for PAN, phone, email, Aadhaar, date of
  // birth or the person's name (a strict rule: "Lender" or "Card" names are allowed).
  await expect(page.getByRole("banner").getByText("Demo for Sure", { exact: true })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toContainText("Demo for Sure · not an official Sure product");
  const fields = await page.locator("input, textarea, select").evaluateAll((els) =>
    els.map((e) => {
      const byIds = (ids: string | null) => (ids ?? "").split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
      const labels = [...((e as HTMLInputElement).labels ?? [])].map((l) => l.textContent).join(" ");
      return [
        e.getAttribute("name"), e.getAttribute("type"), e.getAttribute("inputmode"), e.getAttribute("autocomplete"),
        e.getAttribute("placeholder"), e.getAttribute("aria-label"), byIds(e.getAttribute("aria-labelledby")), e.id, labels,
      ].join(" ");
    }),
  );
  const PERSONAL = /\b(pan|phone|mobile|tel|email|e-mail|aadhaa?r|dob|date of birth|birthday|full ?name|your name|first name|last name|given-name|family-name)\b/i;
  for (const f of fields) expect(f).not.toMatch(PERSONAL);
  // Mock-data notes that exempt amounts must be visible.
  for (const id of await page.locator("[data-mock-data]").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.mockData!))) {
    await expect(page.locator(`#${id}`)).toBeVisible();
  }
  expect(await rupeesWithoutAssumptions(page), page.url()).toEqual([]);
  // Each Sure action button has its own "nothing is sent" line in its card or step. (Links such as
  // the nudge's "Let Sure review my rate" only open the review step, which has its own line.)
  for (const button of await page.getByRole("button", { name: SURE_ACTION }).all()) {
    const owner = button.locator("xpath=ancestor::*[self::section or self::main][1]");
    await expect(owner.getByText("Demo: nothing is sent to Sure.").first(), await button.innerText()).toBeVisible();
  }
}

for (const route of routes) {
  test(`${route.path}: rupee numbers link to assumptions; Sure actions say nothing is sent`, async ({ page }) => {
    if (route.persona) await seedPersona(page, route.persona, route.state);
    await page.goto(route.path);
    if (route.ready) await expect(page.getByTestId(route.ready)).toBeVisible({ timeout: 15_000 });
    await checkPage(page);
  });
}

test("after a band cross: dashboard (sheet closed and open) and the review step with its edit form", async ({ page }) => {
  await seedPersona(page, "P2", { score: 752 });
  for (const path of ["/dashboard", "/dashboard#assumptions", "/review/details"]) {
    await page.goto(path);
    await checkPage(page);
  }
  await page.getByRole("button", { name: "Edit details" }).click();
  await checkPage(page);
});

for (const id of ["P1", "P3"] as const) {
  test(`${id}: dashboard, plan, and the review step without a band cross`, async ({ page }) => {
    await seedPersona(page, id);
    for (const path of ["/dashboard", "/plan", "/review/details"]) {
      await page.goto(path);
      await checkPage(page);
    }
  });
}

test("after the alert tap the card says nothing was sent", async ({ page }) => {
  await seedPersona(page, "P2");
  await page.goto("/plan");
  await page.getByRole("button", { name: "Turn on the Sure alert" }).click();
  await expect(page.getByTestId("alert-card").getByRole("status")).toContainText("Demo: nothing was sent to Sure.");
});

test("after the dispute help tap the page says nothing was sent", async ({ page }) => {
  await seedPersona(page, "P3");
  await page.goto("/report/help?item=p3-pl&issue=not-mine");
  await page.getByRole("button", { name: "Let Sure's team raise and follow up this dispute" }).click();
  await expect(page.getByRole("status").filter({ hasText: "raise this with the bureau" })).toContainText("Demo: nothing was sent to Sure.");
});

test("after asking: every Sure action screen says nothing was sent", async ({ page }) => {
  await seedPersona(page, "P2", { score: 752, reviewRequested: true });
  await page.goto("/review/sent");
  await expect(page.getByText("Demo: nothing was sent to Sure.").first()).toBeVisible();
  await page.getByRole("button", { name: "Explore a switch with Sure" }).click();
  await expect(page.getByRole("status").filter({ hasText: "compare lenders" })).toContainText("Demo: nothing was sent to Sure.");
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
