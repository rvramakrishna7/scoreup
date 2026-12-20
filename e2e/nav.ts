import type { Page } from "@playwright/test";

// Open a page and wait until React has hydrated it (html[data-hydrated="true"], set by
// src/app/hydration-marker.tsx). A click on a button before that is lost: the persona
// cards are buttons, so a test that clicks one first must use this (B-002).
export async function gotoHydrated(page: Page, path: string) {
  await page.goto(path);
  await page.waitForSelector("html[data-hydrated='true']");
}

// A client navigation waits for the server, which under the parallel suite also serves
// every other test and Next's link prefetches. It took up to 2.1 s locally with 8 workers
// and no extra delay, past 8 s when JS chunks were slow, against a 5 s expect default
// (B-003). Route-changing URL checks wait this long; speed itself is T-025's check.
export const NAV = { timeout: 15_000 };
