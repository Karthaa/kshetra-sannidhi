import { expect, test } from "@playwright/test";
import { firstRecordPath, locales } from "./helpers";

const axePath = require.resolve("axe-core/axe.min.js");

interface AxeViolation {
  id: string;
  impact: string | null;
  help: string;
  nodes: { target: string[] }[];
}

async function audit(page: import("@playwright/test").Page): Promise<AxeViolation[]> {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    // @ts-expect-error axe is injected above
    const result = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return result.violations.map((v: AxeViolation) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map((n) => ({ target: n.target })) }));
  });
}

for (const locale of locales) {
  for (const route of ["", "/explore", "/temples", "/districts", "/districts/kannur", "/deities", "/deities/shiva", "/festivals", "/heritage", "/stories", "/traditions", "/sources", "/about", "/about/methodology", "/about/policies", "/contribute", "/search", "/search?q=pooram"]) {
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
