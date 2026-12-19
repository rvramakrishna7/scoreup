import { expect, test } from "@playwright/test";
import { routes } from "./routes";
import { seedPersona } from "./seed";

// No page may scroll sideways, and no visible element may run past the right edge
// (fixed elements such as a bottom tab bar do not add to scrollWidth, so they are checked
// one by one). Phones use mobile emulation so the meta viewport applies, and innerWidth
// must stay equal to the device width: an overflowing page can widen the layout viewport,
// which hides the bug if only scrollWidth is compared.
const viewports = [
  { name: "360", width: 360, height: 780, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
  { name: "375", width: 375, height: 812, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
  { name: "1440", width: 1440, height: 900, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
];

for (const route of routes) {
  for (const v of viewports) {
    test(`no horizontal scroll on ${route.path} at ${v.name} px`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: v.width, height: v.height },
        isMobile: v.isMobile,
        hasTouch: v.hasTouch,
        deviceScaleFactor: v.deviceScaleFactor,
      });
      try {
        if (route.persona) await seedPersona(context, route.persona, route.state);
        const page = await context.newPage();
        await page.goto(route.path, { waitUntil: "load" });
        // The first /api/funnel request of a run boots the in-memory database (PGlite), which can
    // take over 5 s under parallel load; the check itself is unchanged.
    if (route.ready) await expect(page.getByTestId(route.ready)).toBeVisible({ timeout: 15_000 });
        await page.evaluate(() => document.fonts.ready);

        const m = await page.evaluate(() => {
          const doc = document.documentElement;
          const isVisible = (e: Element) => {
            const r = e.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) return false;
            const s = getComputedStyle(e);
            if (s.visibility === "hidden" || s.display === "none") return false;
            // visually hidden helpers (sr-only) clip themselves to nothing
            if (s.clip === "rect(0px, 0px, 0px, 0px)" || s.clipPath === "inset(50%)") return false;
            return true;
          };
          const wide = [...document.querySelectorAll("body *")]
            .filter((e) => isVisible(e) && e.getBoundingClientRect().right > doc.clientWidth + 0.5)
            .slice(0, 5)
            .map(
              (e) =>
                `${e.tagName.toLowerCase()}.${[...e.classList].join(".")} right=${Math.round(e.getBoundingClientRect().right)}`,
            );
          return { inner: window.innerWidth, client: doc.clientWidth, scroll: doc.scrollWidth, wide };
        });
        console.log(
          `${route.path} @${v.name}: innerWidth=${m.inner} clientWidth=${m.client} scrollWidth=${m.scroll} past-edge=${m.wide.length}`,
        );

        expect(m.inner, "layout viewport must equal the device width").toBe(v.width);
        expect(m.scroll, "document must not scroll sideways").toBeLessThanOrEqual(m.client);
        expect(m.wide, "visible elements past the right edge").toEqual([]);
      } finally {
        await context.close();
      }
    });
  }
}
