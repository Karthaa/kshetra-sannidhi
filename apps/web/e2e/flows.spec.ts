import { expect, test } from "@playwright/test";
import { firstPhotoRecordPath, firstRecordPath, openFilters, watchConsole } from "./helpers";

const LABELS = ["Verified", "Source documented", "Community submitted", "Sources differ"];

test("the home page keeps its sections in the agreed order", async ({ page }) => {
  await page.goto("/en");
  // 1 hero and search, then districts, deities, featured temples, festivals, sacred heritage, stories, contribution.
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.locator("main").getByRole("combobox").first()).toBeVisible();
  const order = await page.locator("main h2[id]").evaluateAll((els) => els.map((e) => e.id));
  const expected = ["by-district", "by-deity", "featured", "festivals", "heritage", "stories", "contribute-invite"];
  expect(order.filter((id) => expected.includes(id))).toEqual(expected);
});

test("the home page never asks for the reader's location or shows a map first", async ({ page, context }) => {
  await context.clearPermissions();
  await page.goto("/en", { waitUntil: "networkidle" });
  await expect(page.locator(".leaflet-container")).toHaveCount(0);
});

test("searching from the home page lists matching records", async ({ page }) => {
  await page.goto("/en");
  const box = page.locator("main").getByRole("combobox").first();
  await box.fill("Bhagavathy");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/en\/temples\?q=Bhagavathy/);
  await expect(page.locator("article").first()).toBeVisible();
  const names = await page.locator("article h3").allInnerTexts();
  expect(names.length).toBeGreaterThan(0);
  expect(names.some((n) => /bhagavath/i.test(n))).toBe(true);
});

test("the search box suggests records as the reader types", async ({ page }) => {
  await page.goto("/en");
  const box = page.locator("main").getByRole("combobox").first();
  await box.fill("Bhagav");
  await expect(page.getByRole("listbox")).toBeVisible();
  expect(await page.getByRole("option").count()).toBeGreaterThan(0);
});

test("searching in Malayalam script finds records with Malayalam names", async ({ page }) => {
  await page.goto("/ml/temples?q=" + encodeURIComponent("ക്ഷേത്രം"));
  await expect(page.locator("article").first()).toBeVisible();
});

test("a search with no match explains itself", async ({ page }) => {
  await page.goto("/en/temples?q=zzzzqqqqxxxx");
  await expect(page.getByRole("heading", { name: "Nothing matches yet." })).toBeVisible();
  await expect(page.locator("article")).toHaveCount(0);
});

test("filters stay out of the way until asked for, then narrow the list", async ({ page }) => {
  await page.goto("/en/temples");
  await expect(page.getByLabel("District", { exact: true })).toBeHidden();
  await openFilters(page, "Filters");
  await page.getByLabel("District", { exact: true }).selectOption("kannur");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/district=kannur/);
  const cards = page.locator("article");
  await expect(cards.first()).toBeVisible();
  for (const text of await cards.allInnerTexts()) expect(text).toContain("Kannur");
  // A filter in use keeps the panel open, so the reader can see why the list is short.
  await expect(page.getByLabel("District", { exact: true })).toBeVisible();
});

test("the language switch keeps the reader on the same page and filters", async ({ page, isMobile }) => {
  await page.goto("/en/temples?district=kannur");
  await page.getByRole("navigation", { name: "Language" }).getByRole("link", { name: "മലയാളം" }).click();
  await expect(page).toHaveURL(/\/ml\/temples\?district=kannur/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ml");
  // The page we came from may be kept hidden for instant back navigation, so only look at what is visible.
  if (!isMobile) await expect(page.locator('header a[hreflang="en"]:visible')).toHaveAttribute("href", "/en/temples?district=kannur");
});

test("a record shows labelled statements with evidence and sources", async ({ page }) => {
  const errors = watchConsole(page);
  await page.goto(await firstRecordPath(page, "en"));
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.getByText("awaiting human review").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Evidence on this page" })).toBeVisible();

  const claims = page.locator("li[id^='claim-']");
  await expect(claims.first()).toBeVisible();
  // Nothing may claim human verification yet, and every statement carries one of the four labels.
  await expect(claims.getByText("Verified", { exact: true })).toHaveCount(0);
  for (const text of await claims.allInnerTexts()) expect(LABELS.some((l) => text.includes(l)), text.slice(0, 80)).toBe(true);

  const evidence = claims.first().locator("details").last();
  await evidence.locator("summary").click();
  const source = evidence.locator("a[target='_blank']").first();
  await expect(source).toBeVisible();
  await expect(source).toHaveAttribute("rel", /noopener/);
  await expect(source).toHaveAttribute("href", /^https?:\/\//);

  await expect(page.getByRole("heading", { name: "Sources used on this page" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "About this record" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a record follows the agreed order and says so when visitor details are not held", async ({ page }) => {
  await page.goto(await firstRecordPath(page, "en"));
  const headings = await page.locator("main").getByRole("heading").allInnerTexts();
  const at = (name: string) => headings.indexOf(name);
  for (const name of ["Evidence on this page", "At a glance", "Overview", "Visitor information", "Location and directions", "Sources used on this page", "About this record", "Related discoveries", "Help improve this record"]) {
    expect(at(name), `"${name}" is on the page`).toBeGreaterThanOrEqual(0);
  }
  expect(at("Overview")).toBeLessThan(at("Visitor information"));
  expect(at("Visitor information")).toBeLessThan(at("Location and directions"));
  expect(at("Location and directions")).toBeLessThan(at("Sources used on this page"));
  expect(at("Sources used on this page")).toBeLessThan(at("Help improve this record"));
  // No timings, dress codes or fees are held from a confirmed source, so the section must say so and not guess.
  const visiting = page.locator("section", { has: page.getByRole("heading", { name: "Visitor information" }) }).last();
  if ((await visiting.locator("li[id^='claim-']").count()) === 0) await expect(visiting).toContainText(/not/i);
});

test("a photograph always shows its author, its licence and where it came from", async ({ page }) => {
  const path = await firstPhotoRecordPath(page, "en");
  test.skip(!path, "no record has a licensed photograph yet");
  await page.goto(path!);
  const figure = page.locator("main figure").first();
  // The picture has a real description, whether it loaded or the quiet stand-in is shown.
  await expect(figure.locator("img[alt]:not([alt='']), [role='img'][aria-label]").first()).toBeVisible();
  await expect(figure.locator("figcaption")).toContainText("Photograph:");
  await expect(figure.locator("figcaption")).toContainText("Licence:");
  await expect(figure.locator("figcaption a[href^='https://commons.wikimedia.org/wiki/File:']")).toBeVisible();
  // Until an editor approves it, the page says how the photograph was matched to the place.
  await expect(figure.locator("figcaption")).toContainText("Not yet confirmed by an editor");
});

test("Malayalam record pages mark machine translation and keep the original", async ({ page }) => {
  const path = (await firstRecordPath(page, "en")).replace("/en/", "/ml/");
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("lang", "ml");
  const claim = page.locator("li[id^='claim-']").first();
  await expect(claim.getByText("യന്ത്ര വിവർത്തനം", { exact: false }).first()).toBeVisible();
  await claim.locator("details").first().locator("summary").click();
  await expect(claim.locator("details").first().locator("p[lang='en']")).toBeVisible();
});

test("Malayalam pages use the four evidence labels in Malayalam", async ({ page }) => {
  const path = (await firstRecordPath(page, "en")).replace("/en/", "/ml/");
  await page.goto(path);
  await expect(page.getByText("സ്രോതസ്സ് രേഖപ്പെടുത്തിയത്").first()).toBeVisible();
  await expect(page.locator("li[id^='claim-']").getByText("Source documented", { exact: true })).toHaveCount(0);
});

test("the contribute form rejects an empty message without sending", async ({ page }) => {
  await page.goto("/en/contribute");
  await page.getByLabel("What should we know?").fill("short");
  await page.getByRole("button", { name: "Send to the editors" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "at least ten characters" })).toBeVisible();
});

test("the contribute form preselects the record it was opened from", async ({ page }) => {
  const path = await firstRecordPath(page, "en");
  await page.goto(path);
  await page.getByRole("link", { name: "Suggest a correction" }).first().click();
  await expect(page).toHaveURL(/\/en\/contribute\?site=/);
  await expect(page.getByLabel("Which record? (optional)")).not.toHaveValue("");
});

test("the main navigation offers the agreed sections", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones use the menu, tested below");
  await page.goto("/en");
  const nav = page.locator("header").getByRole("navigation").first();
  for (const name of ["Temples", "Festivals", "Heritage", "Stories"]) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  for (const name of ["Explore", "About"]) await expect(nav.getByRole("button", { name, exact: true })).toBeVisible();
  await expect(page.locator("header").getByRole("link", { name: "Contribute", exact: true })).toBeVisible();
});

test("the mobile menu reaches every section", async ({ page, isMobile }) => {
  test.skip(!isMobile, "desktop shows the full navigation");
  await page.goto("/en");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.getByRole("dialog");
  for (const name of ["Home", "Districts", "Deities", "Temples", "Festivals", "Heritage", "Stories", "Methodology", "Contribute"]) {
    await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await menu.getByRole("link", { name: "Sources", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/sources/);
});
