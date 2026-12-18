import { expect, test } from "@playwright/test";
import { routes } from "./routes";

// No page may scroll sideways. Phones use mobile emulation so the meta viewport applies,
// and innerWidth must stay equal to the device width (a page that overflows can widen
// the layout viewport, which hides the bug if only scrollWidth is compared).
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
      const page = await context.newPage();
      await page.goto(route.path, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);

      const m = await page.evaluate(() => {
        const doc = document.documentElement;
        const wide = [...document.querySelectorAll("body *")]
          .filter((e) => e.getBoundingClientRect().right > doc.clientWidth + 0.5)
          .slice(0, 5)
          .map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join(".")}`);
        return { inner: window.innerWidth, client: doc.clientWidth, scroll: doc.scrollWidth, wide };
      });
      console.log(
        `${route.path} @${v.name}: innerWidth=${m.inner} clientWidth=${m.client} scrollWidth=${m.scroll}`,
      );

      expect(m.inner, "layout viewport must equal the device width").toBe(v.width);
      expect(m.scroll, `elements past the right edge: ${m.wide.join("; ")}`).toBeLessThanOrEqual(
        m.client,
      );
      await context.close();
    });
  }
}
