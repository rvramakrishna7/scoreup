import type { Page } from "@playwright/test";

// Open a page and wait until React has hydrated it (html[data-hydrated="true"], set by
// src/app/hydration-marker.tsx). A click on a button before that is lost: the persona
// cards are buttons, so a test that clicks one first must use this (B-002).
export async function gotoHydrated(page: Page, path: string) {
  await page.goto(path);
  await page.waitForSelector("html[data-hydrated='true']");
}

