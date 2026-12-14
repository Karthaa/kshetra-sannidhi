import { expect, test } from "@playwright/test";
import { FESTIVAL, horizontalOverflow, locales, watchConsole } from "./helpers";

const routes = [
  "", "/explore", "/temples", "/districts", "/districts/kannur", "/deities", "/deities/shiva", "/festivals", "/heritage", "/stories",
  "/traditions", "/sources", "/about", "/about/methodology", "/about/policies", "/about/contact", "/contribute", "/map", "/listed", "/search", "/search?q=bhagavathy", "/support", "/festivals?district=thrissur", `/festivals/${FESTIVAL}`,
];

for (const locale of locales) {
  for (const route of routes) {
    test(`${locale}${route || "/"} renders cleanly`, async ({ page }) => {
      const errors = watchConsole(page);
      const response = await page.goto(`/${locale}${route}`, { waitUntil: "networkidle" });
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator("main#main")).toBeVisible();
      expect(await horizontalOverflow(page), "page must not scroll sideways").toBeLessThanOrEqual(0);
      expect(errors, "no console errors").toEqual([]);
    });
  }
}

test("the bare address sends readers to a language", async ({ request }) => {
  const res = await request.get("/", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers()["location"]).toMatch(/\/en$/);
});

test("a Malayalam browser is sent to the Malayalam site", async ({ request }) => {
  const res = await request.get("/", { maxRedirects: 0, headers: { "accept-language": "ml-IN,ml;q=0.9,en;q=0.5" } });
  expect(res.headers()["location"]).toMatch(/\/ml$/);
});

test("unknown addresses return a real 404", async ({ request }) => {
  for (const path of ["/en/temples/this-record-does-not-exist", "/en/districts/atlantis", "/en/deities/nobody-here", "/en/nothing-here", "/ml/temples/this-record-does-not-exist"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
  }
});

test("a research preview is not indexable", async ({ page }) => {
  await page.goto("/en");
  const note = page.getByText("Not yet reviewed by human editors", { exact: false });
  if ((await note.count()) === 0) test.skip(true, "not in preview mode");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
