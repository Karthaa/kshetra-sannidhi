import { expect, test } from "@playwright/test";
import { audit, locales, watchConsole } from "./helpers";

// Map tiles come from openstreetmap.org, which tests do not call: a plain tile stands in for them.
const TILE = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e8eef0"/></svg>');

test.beforeEach(async ({ page }) => {
  await page.route("**/tile.openstreetmap.org/**", (r) => r.fulfill({ body: TILE, contentType: "image/svg+xml" }));
});

for (const locale of locales) {
  test(`${locale}: places that would overlap are grouped, and opening a group shows its places`, async ({ page }) => {
    const errors = watchConsole(page);
    await page.goto(`/${locale}/map`, { waitUntil: "networkidle" });
    const map = page.getByRole("application");
    await expect(map.locator(".map-group").first()).toBeVisible();

    // Every place on the list is on the map, either on its own or inside a group.
    const listed = await page.locator("#map-list + ul > li").count();
    const counted = async () =>
      map.evaluate((m) => {
        const inGroups = [...m.querySelectorAll(".map-group [aria-hidden]")].reduce((n, s) => n + Number(s.textContent), 0);
        return inGroups + m.querySelectorAll(".map-dot").length;
      });
    expect(await counted()).toBe(listed);

    // No two numbered circles cover each other.
    const boxes = await map.locator(".map-group").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        const overlap = a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        expect(overlap, `groups ${i} and ${j} overlap`).toBe(false);
      }

    // A group is a button with a name that says how many places it holds; opening it zooms in.
    const group = map.getByRole("button", { name: locale === "en" ? /places here/ : /സ്ഥലങ്ങൾ/ }).first();
    const dotsBefore = await map.locator(".map-dot").count();
    await group.click();
    await expect.poll(() => map.locator(".map-dot").count()).toBeGreaterThan(dotsBefore);
    expect(await counted()).toBe(listed);

    // A single place opens a popup that links to its record.
    await map.locator(".map-dot").first().click({ force: true });
    await expect(map.locator(".leaflet-popup a.map-popup-name")).toHaveAttribute("href", new RegExp(`^/${locale}/temples/`));
    expect(errors).toEqual([]);
  });

  test(`${locale}: the map stays under the page header when the page scrolls, and passes the audit`, async ({ page }) => {
    await page.goto(`/${locale}/map`, { waitUntil: "networkidle" });
    const map = page.getByRole("application");
    await expect(map.locator(".map-group").first()).toBeVisible();
    const headerOnTop = await page.evaluate(() => {
      const m = document.querySelector(".leaflet-container") as HTMLElement;
      window.scrollTo(0, m.getBoundingClientRect().top + window.scrollY - 20);
      const h = document.querySelector("header") as HTMLElement;
      const r = h.getBoundingClientRect();
      return [0.1, 0.5, 0.9].every((f) => h.contains(document.elementFromPoint(r.left + r.width * f, r.bottom - 4)));
    });
    expect(headerOnTop).toBe(true);
    expect(await audit(page)).toEqual([]);
  });
}
