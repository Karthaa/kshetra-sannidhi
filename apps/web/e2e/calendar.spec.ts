import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { MALAYALAM_MONTHS, NAKSHATRAS } from "../../../packages/panchangam/src/names.ts";
import { audit, horizontalOverflow, locales, settled } from "./helpers";

// The Malayalam Calendar and the Pirannal Finder. Every value is calculated, so these tests check that
// the pages say so, that the values agree with the calculated days already stored on staging, and that
// the finder never keeps or exposes a date of birth.

const CALCULATED = { en: "Calculated · confirm with the temple", ml: "കണക്കാക്കിയത് · ക്ഷേത്രത്തിൽ ഉറപ്പാക്കുക" };

/** The public address and publishable key of the staging database, read from the app's settings. */
function publicStaging(): { url: string; key: string } | null {
  try {
    const env = Object.fromEntries(
      readFileSync(".env.local", "utf8").split(/\r?\n/).map((l) => l.match(/^\s*(NEXT_PUBLIC_[A-Z_]+)\s*=\s*"?([^"]*)"?\s*$/)).filter(Boolean).map((m) => [m![1], m![2]]),
    );
    const url = env.NEXT_PUBLIC_SUPABASE_URL, key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    return url && key ? { url, key } : null;
  } catch {
    return null;
  }
}

async function dates(page: Page) {
  await settled(page);
  return page.locator('[role="grid"] button');
}

const explained = (page: Page) => page.locator('section[aria-labelledby="calendar-explained"]');

test.describe("the Malayalam Calendar", () => {
  for (const locale of locales) {
    test(`${locale}: the month opens with today, labels every group of values as calculated, and passes the accessibility audit`, async ({ page }) => {
      await page.goto(`/${locale}/calendar`, { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(locale === "ml" ? "മലയാളം കലണ്ടർ" : "Malayalam Calendar");
      const list = await dates(page);
      expect(await list.count()).toBeGreaterThanOrEqual(28);
      // Today is chosen at first and explained in plain words beside the month.
      await expect(page.locator('[role="grid"] [aria-selected="true"] button')).toHaveAttribute("aria-current", "date");
      await expect(explained(page)).toContainText(locale === "ml" ? "നക്ഷത്രങ്ങളിൽ ഒന്ന്" : "one of the 27 stars");
      await expect(page.locator('[aria-current="date"]')).toHaveCount(1);
      // The today panel and the month each carry the label.
      await expect(page.getByText(CALCULATED[locale], { exact: true })).toHaveCount(2);
      await expect(page.getByRole("heading", { name: locale === "ml" ? "ഈ വിവരങ്ങൾ എങ്ങനെ കണക്കാക്കുന്നു" : "How these values are calculated" })).toBeVisible();
      expect(await audit(page)).toEqual([]);
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    });
  }

  test("November 2026 shows exactly the calculated days stored on staging", async ({ page }) => {
    const staging = publicStaging();
    test.skip(!staging, "the staging address is not configured here");
    const answer = await fetch(`${staging!.url}/rest/v1/pc_days?location_code=eq.thrissur&civil_date=gte.2026-11-01&civil_date=lte.2026-11-30&order=civil_date&select=civil_date,ml_month,ml_day,nakshatra_at_sunrise,tithi_at_sunrise,sunrise`, {
      headers: { apikey: staging!.key, Authorization: `Bearer ${staging!.key}` },
    });
    expect(answer.ok).toBe(true);
    const stored = (await answer.json()) as { civil_date: string; ml_month: number; ml_day: number; nakshatra_at_sunrise: number; sunrise: string }[];
    expect(stored.length).toBe(30);

    await page.goto("/en/calendar?month=2026-11", { waitUntil: "domcontentloaded" });
    const list = await dates(page);
    await expect(list).toHaveCount(30);
    for (const [i, day] of stored.entries()) {
      const cell = list.nth(i);
      const label = await cell.locator(".sr-only").textContent();
      const month = MALAYALAM_MONTHS[day.ml_month - 1].en;
      expect(label, day.civil_date).toContain(`${month} ${day.ml_day}, `);
      expect(label, day.civil_date).toContain(NAKSHATRAS[day.nakshatra_at_sunrise - 1].en);
      // Choosing the date explains it, with the stored sunrise.
      await cell.click();
      const sunrise = new Date(Math.round((Date.parse(day.sunrise) + 330 * 60_000) / 60_000) * 60_000).toISOString().slice(11, 16);
      await expect(explained(page), day.civil_date).toContainText(`The Sun rises at ${sunrise}`);
    }
  });

  test("the place changes sunrise, and a month outside 1900 to 2100 falls back with a note", async ({ page }) => {
    await page.goto("/en/calendar?month=2026-11", { waitUntil: "domcontentloaded" });
    await (await dates(page)).first().click();
    const thrissur = await explained(page).innerText();
    await page.goto("/en/calendar?month=2026-11&place=kasaragod", { waitUntil: "domcontentloaded" });
    await (await dates(page)).first().click();
    const kasaragod = await explained(page).innerText();
    expect(kasaragod).not.toBe(thrissur);
    await expect(page.locator("#calendar-place")).toHaveValue("kasaragod");

    await page.goto("/en/calendar?month=2150-01", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("The calendar covers 1900 to 2100.")).toBeVisible();
    await page.goto("/en/calendar?place=nowhere&month=nonsense", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#calendar-place")).toHaveValue("thrissur");
  });

  for (const locale of locales) {
    test(`${locale}: a day page lists every element from sunrise to sunrise, is kept out of search engines, and passes the audit`, async ({ page }) => {
      const response = await page.goto(`/${locale}/calendar/2026-11-21`, { waitUntil: "domcontentloaded" });
      expect(response?.status()).toBe(200);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      await expect(page.getByText(CALCULATED[locale], { exact: true })).toBeVisible();
      // Four tables: star, tithi, yoga and karana, each opening with what holds at sunrise.
      await expect(page.locator("main table")).toHaveCount(4);
      await expect(page.getByText(locale === "ml" ? "ഉത്രട്ടാതി" : "Uthruttathi", { exact: true }).first()).toBeVisible();
      expect(await audit(page)).toEqual([]);
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    });
  }

  test("a date that does not exist, or lies outside the calendar's years, is not found", async ({ request }) => {
    for (const date of ["2026-02-30", "2101-01-01", "1899-12-31", "today", "2026-1-1"]) {
      expect((await request.get(`/en/calendar/${date}`)).status(), date).toBe(404);
    }
  });
});

test.describe("the Pirannal Finder", () => {
  for (const locale of locales) {
    test(`${locale}: a star and month give the days for the next two birth months, labelled as calculated`, async ({ page }) => {
      await page.goto(`/${locale}/calendar/pirannal`, { waitUntil: "domcontentloaded" });
      const form = page.getByRole("form");
      // The fields belong to the page's script; it is ready when the button is.
      await expect(form.locator('button[type="submit"]')).toBeEnabled();
      await form.locator("select").nth(0).selectOption("13"); // Atham
      await form.locator("select").nth(1).selectOption("2"); // Kanni
      const address = page.url();
      await form.locator('button[type="submit"]').click();
      const months = page.locator("ol > li h3");
      await expect(months).toHaveCount(2);
      await expect(page.getByText(CALCULATED[locale], { exact: true })).toBeVisible();
      expect(page.url()).toBe(address);
      expect(await audit(page)).toEqual([]);
    });
  }

  test("a date of birth on which two stars ran asks for the time; with a time it answers; the date never reaches the address", async ({ page }) => {
    const sent: string[] = [];
    page.on("request", (r) => sent.push(r.url()));
    await page.goto("/en/calendar/pirannal", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: "Find my pirannal" })).toBeEnabled();
    await page.getByLabel("From my date of birth").check();
    await page.getByLabel("Date of birth", { exact: true }).fill("2026-11-21");
    await page.getByRole("button", { name: "Find my pirannal" }).click();
    await expect(page.getByText("More than one star ran on that date.", { exact: false })).toBeVisible();
    await expect(page.getByText(/Uthruttathi: until 06:51/)).toBeVisible();

    await page.getByLabel("Time of birth (optional)").fill("12:00");
    await page.getByRole("button", { name: "Find my pirannal" }).click();
    await expect(page.locator("dd").filter({ hasText: /^Revathi$/ })).toBeVisible();
    await expect(page.locator("dd").filter({ hasText: /^Vrischikam$/ })).toBeVisible();
    expect(sent.some((u) => u.includes("2026-11-21") || u.includes("12%3A00"))).toBe(false);
  });

  test("a birth date in the future is refused in the form", async ({ page }) => {
    await page.goto("/en/calendar/pirannal", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: "Find my pirannal" })).toBeEnabled();
    await page.getByLabel("From my date of birth").check();
    await page.getByLabel("Date of birth", { exact: true }).fill("2099-01-01");
    await page.getByRole("button", { name: "Find my pirannal" }).click();
    await expect(page.getByRole("form").getByRole("alert")).toHaveText("Give a date of birth between 1900 and today.");
  });
});

// The finder's action, called directly: whatever arrives is checked on the server, and a refusal says
// only what was wrong, never echoing what was sent.
const MANIFEST = path.join(__dirname, "..", ".next", "server", "server-reference-manifest.json");

function finderAction(): string | null {
  if (process.env.E2E_BASE_URL || !existsSync(MANIFEST)) return null;
  const listed = JSON.parse(readFileSync(MANIFEST, "utf8")).node as Record<string, { filename?: string; exportedName?: string }>;
  return Object.entries(listed).find(([, a]) => a.filename?.endsWith("calendar/actions.ts") && a.exportedName === "findPirannal")?.[0] ?? null;
}

test.describe("the Pirannal Finder's action, called directly", () => {
  test.skip(({ isMobile }) => isMobile, "one browser is enough for requests");

  test("anything malformed is refused by name, and a good question is answered", async ({ request }) => {
    const id = finderAction();
    test.skip(!id, "the build's list of actions is not beside the tests, so they cannot be called directly");
    const call = async (body: unknown) =>
      (await request.post("/en/calendar/pirannal", { headers: { "Next-Action": id!, "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component" }, data: JSON.stringify([body]) })).text();
    const refused = (error: string) => new RegExp(`(^|\\n)[0-9a-f]+:\\{"ok":false,"error":"${error}"\\}(\\n|$)`);
    expect(await call(null)).toMatch(refused("invalid"));
    expect(await call({ mode: "star", star: 13, month: 2, place: "elsewhere" })).toMatch(refused("invalid"));
    expect(await call({ mode: "star", star: 28, month: 2, place: "thrissur" })).toMatch(refused("star"));
    expect(await call({ mode: "star", star: 13, month: 0, place: "thrissur" })).toMatch(refused("month"));
    expect(await call({ mode: "birth", birthDate: "2999-01-01", place: "thrissur" })).toMatch(refused("date"));
    expect(await call({ mode: "birth", birthDate: "1850-01-01", place: "thrissur" })).toMatch(refused("date"));
    expect(await call({ mode: "birth", birthDate: "2000-02-30", place: "thrissur" })).toMatch(refused("date"));
    const badTime = await call({ mode: "birth", birthDate: "2000-01-15", birthTime: "25:00", place: "thrissur" });
    expect(badTime).toMatch(refused("time"));
    expect(badTime).not.toContain("2000-01-15");
    const good = await call({ mode: "birth", birthDate: "2000-01-15", birthTime: "09:30", place: "thrissur" });
    expect(good).toMatch(/"ok":true,"answer":\{"kind":"found","from":"birth"/);
  });
});
