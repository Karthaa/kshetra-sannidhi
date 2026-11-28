import { expect, test } from "@playwright/test";
import { FESTIVAL, firstRecordPath, horizontalOverflow, locales, widths } from "./helpers";

// Every key page, in both languages, at each of the nine design widths: nothing may push the page sideways.
const routes = ["", "/temples", "/temples?q=bhagavathy&sort=sources", "/districts/thrissur", "/deities", "/festivals", "/heritage", "/stories", "/contribute", "/about/methodology", "/about/contact", "/search?q=bhagavathy", "/support", "/desk", `/festivals/${FESTIVAL}`];

test.describe("nine design widths", () => {
  test.skip(({ isMobile }) => isMobile, "the widths are set here, so one browser is enough");

  for (const locale of locales) {
    test(`${locale}: no page scrolls sideways at any design width`, async ({ page }) => {
      test.setTimeout(240_000);
      const record = (await firstRecordPath(page, "en")).replace("/en/", `/${locale}/`);
      const problems: string[] = [];
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        for (const path of [...routes.map((r) => `/${locale}${r}`), record]) {
          const response = await page.goto(path, { waitUntil: "domcontentloaded" });
          await page.evaluate(() => document.fonts.ready);
          const over = await horizontalOverflow(page);
          if (response?.status() !== 200 || over > 0) problems.push(`${width}px ${path}: status ${response?.status()}, ${over}px too wide`);
        }
      }
      expect(problems).toEqual([]);
    });
  }
});
