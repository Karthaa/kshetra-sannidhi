import { expect, test } from "@playwright/test";
import { FESTIVAL, firstRecordPath, horizontalOverflow, locales, settled, widths } from "./helpers";

// Every key page, in both languages, at each of the nine design widths: nothing may push the page sideways.
// The two addresses with "page=" open the middle of a long list, where the row of page numbers is at its widest.
const routes = ["", "/temples", "/temples?page=5", "/temples?q=bhagavathy&sort=sources", "/districts/thrissur", "/deities", "/festivals", "/calendar", "/calendar/pirannal", "/calendar/2026-11-21", "/listed", "/listed?district=kannur&page=3", "/heritage", "/stories", "/contribute", "/about/methodology", "/about/contact", "/search?q=bhagavathy", "/search?q=temple&kind=site&page=4", "/support", "/desk", `/festivals/${FESTIVAL}`];

test.describe("nine design widths", () => {
  test.skip(({ isMobile }) => isMobile, "the widths are set here, so one browser is enough");

  // The measurements below mean nothing unless the page is complete when they are taken. This list is
  // sent after the rest of its page, so it is the proof that the wait works.
  test("a list sent after the rest of its page is in place before anything is measured", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto("/en/temples?page=5", { waitUntil: "domcontentloaded" });
    await settled(page);
    const seen = await page.evaluate(() => ({
      records: document.querySelectorAll("article h3 a").length,
      pageRow: Math.round(document.querySelector('nav[aria-label="Pages"]')?.getBoundingClientRect().width ?? 0),
      rowHeight: Math.round(document.querySelector('nav[aria-label="Pages"]')?.getBoundingClientRect().height ?? 0),
    }));
    expect(seen.records).toBeGreaterThan(0);
    expect(seen.pageRow).toBeGreaterThan(0);
    // On the narrowest phone the row of page numbers stays on one line: one 44-pixel-high row, not two.
    expect(seen.rowHeight).toBeLessThan(60);
  });

  for (const locale of locales) {
    test(`${locale}: no page scrolls sideways at any design width`, async ({ page }) => {
      test.setTimeout(360_000);
      const record = (await firstRecordPath(page, "en")).replace("/en/", `/${locale}/`);
      const problems: string[] = [];
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        for (const path of [...routes.map((r) => `/${locale}${r}`), record]) {
          const response = await page.goto(path, { waitUntil: "domcontentloaded" });
          await settled(page);
          const over = await horizontalOverflow(page);
          if (response?.status() !== 200 || over > 0) problems.push(`${width}px ${path}: status ${response?.status()}, ${over}px too wide`);
        }
      }
      expect(problems).toEqual([]);
    });
  }
});
