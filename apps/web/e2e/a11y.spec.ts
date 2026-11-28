import { expect, test } from "@playwright/test";
import { FESTIVAL, audit, firstRecordPath, locales } from "./helpers";

for (const locale of locales) {
  for (const route of ["", "/explore", "/temples", "/districts", "/districts/kannur", "/deities", "/deities/shiva", "/festivals", "/heritage", "/stories", "/traditions", "/sources", "/about", "/about/methodology", "/about/policies", "/about/contact", "/contribute", "/search", "/search?q=pooram", "/support", "/desk", "/festivals?district=thrissur", `/festivals/${FESTIVAL}`]) {
    test(`${locale}${route || "/"} has no WCAG A/AA violations that axe can detect`, async ({ page }) => {
      await page.goto(`/${locale}${route}`, { waitUntil: "networkidle" });
      expect(await audit(page)).toEqual([]);
    });
  }

  test(`${locale} record page has no WCAG A/AA violations that axe can detect`, async ({ page }) => {
    await page.goto((await firstRecordPath(page, "en")).replace("/en/", `/${locale}/`), { waitUntil: "networkidle" });
    expect(await audit(page)).toEqual([]);
  });
}
