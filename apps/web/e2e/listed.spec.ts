import { expect, test } from "@playwright/test";
import { audit, locales, settled } from "./helpers";

// Places OpenStreetMap lists that this site has not documented. They come from a data file in the
// repository (scripts/build_osm_listed.py), not from staging, so the numbers here are fixed.

for (const locale of locales) {
  test(`${locale}: listed places are labelled as not yet documented, credit OpenStreetMap, and pass the audit`, async ({ page }) => {
    await page.goto(`/${locale}/listed`);
    await settled(page);
    const rows = page.locator("main ul > li").filter({ has: page.getByRole("link", { name: locale === "en" ? "Send what you know" : "അറിയാവുന്നത് അയയ്ക്കുക" }) });
    await expect(rows).toHaveCount(25);
    await expect(rows.first()).toContainText(locale === "en" ? "Listed · not yet documented" : "ഇതുവരെ രേഖപ്പെടുത്തിയിട്ടില്ല");
    await expect(rows.first().locator('a[href^="https://www.openstreetmap.org/"]')).toHaveAttribute("rel", /noopener/);
    await expect(page.locator('a[href="https://www.openstreetmap.org/copyright"]')).toBeVisible();
    await expect(page.locator("main")).toContainText("OpenStreetMap");
    expect(await audit(page)).toEqual([]);
  });
}

test("the list can be searched by name and narrowed to a district", async ({ page }) => {
  await page.goto("/en/listed?district=wayanad&q=vishnu");
  await settled(page);
  const names = page.locator("main ul > li p.font-display");
  const n = await names.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const row = page.locator("main ul > li").nth(i);
    await expect(row).toContainText("Wayanad district");
    expect((await row.innerText()).toLowerCase()).toContain("vishnu");
  }
  await expect(page.getByLabel("District")).toHaveValue("wayanad");
});

test("sending what you know about a listed place names it in the form, without choosing a documented record", async ({ page }) => {
  await page.goto("/en/listed?district=kannur");
  await settled(page);
  const row = page.locator("main ul > li").first();
  const name = (await row.locator("p.font-display").innerText()).trim();
  await row.getByRole("link", { name: "Send what you know" }).click();
  await expect(page).toHaveURL(/\/en\/contribute\?listed=[nwr][0-9]+$/);
  await expect(page.getByText("You are telling us about")).toBeVisible();
  await expect(page.locator("main")).toContainText(name);
  await expect(page.locator("#subject")).toHaveValue(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\(OpenStreetMap (node|way|relation)/[0-9]+\\)$`));
  await expect(page.locator('input[name="topic"][value="new_site"]')).toBeChecked();
  await expect(page.locator("#site_id")).toHaveValue("");
});

test("an unknown listed place adds nothing to the form", async ({ page }) => {
  await page.goto("/en/contribute?listed=n0");
  await expect(page.getByText("You are telling us about")).toHaveCount(0);
  await expect(page.locator("#subject")).toHaveValue("");
});

test("a district page points to the places listed there", async ({ page }) => {
  await page.goto("/en/districts/wayanad");
  const link = page.getByRole("link", { name: "See the listed places" });
  await expect(link).toHaveAttribute("href", "/en/listed?district=wayanad");
  await expect(page.locator("main")).toContainText("OpenStreetMap also lists");
});

test("the map shows listed places only when asked, apart from the documented ones", async ({ page }) => {
  const tile = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e8eef0"/></svg>');
  await page.route("**/tile.openstreetmap.org/**", (r) => r.fulfill({ body: tile, contentType: "image/svg+xml" }));
  let fetched = 0;
  page.on("request", (r) => { if (r.url().endsWith("/data/osm-listed-points.json")) fetched++; });
  await page.goto("/en/map", { waitUntil: "networkidle" });
  const map = page.getByRole("application");
  await expect(map.locator(".map-group").first()).toBeVisible();
  expect(fetched).toBe(0);
  await expect(map.locator(".map-group-listed")).toHaveCount(0);
  const documented = await map.locator(".map-group, .map-dot").count();

  const toggle = page.getByLabel("Also show places listed in OpenStreetMap");
  await toggle.check();
  await expect(map.locator(".map-group-listed").first()).toBeVisible();
  expect(fetched).toBe(1);
  expect(await map.locator(".map-group, .map-dot").count()).toBe(documented);
  await expect(map.getByRole("button", { name: /listed places here/ }).first()).toBeVisible();

  await toggle.uncheck();
  await expect(map.locator(".map-group-listed")).toHaveCount(0);
});
