import { expect, test } from "@playwright/test";
import { firstRecordPath, watchConsole } from "./helpers";

test("searching from the home page lists matching records", async ({ page }) => {
  await page.goto("/en");
  const box = page.getByRole("searchbox").first();
  await box.fill("Bhagavathy");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/en\/temples\?q=Bhagavathy/);
  await expect(page.locator("article").first()).toBeVisible();
  const names = await page.locator("article h3").allInnerTexts();
  expect(names.length).toBeGreaterThan(0);
  expect(names.some((n) => /bhagavath/i.test(n))).toBe(true);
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

test("filtering by district only shows that district", async ({ page }) => {
  await page.goto("/en/temples");
  await page.getByLabel("District").selectOption("kannur");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/district=kannur/);
  const cards = page.locator("article");
  await expect(cards.first()).toBeVisible();
  for (const text of await cards.allInnerTexts()) expect(text).toContain("Kannur");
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
  await expect(page.getByText("Verified", { exact: true })).toHaveCount(0); // nothing may claim human verification yet

  const claim = page.locator("li[id^='claim-']").first();
  await expect(claim).toBeVisible();
  const evidence = claim.locator("details").last();
  await evidence.locator("summary").click();
  const source = evidence.locator("a[target='_blank']").first();
  await expect(source).toBeVisible();
  await expect(source).toHaveAttribute("rel", /noopener/);
  await expect(source).toHaveAttribute("href", /^https?:\/\//);

  await expect(page.getByRole("heading", { name: "Sources used on this page" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "About this record" })).toBeVisible();
  expect(errors).toEqual([]);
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

test("the contribute form rejects an empty message without sending", async ({ page }) => {
  await page.goto("/en/contribute");
  await page.getByLabel("What should we know?").fill("short");
  await page.getByRole("button", { name: "Send to the editors" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "at least ten characters" })).toBeVisible();
});

test("the contribute form preselects the record it was opened from", async ({ page }) => {
  const path = await firstRecordPath(page, "en");
  await page.goto(path);
  await page.getByRole("link", { name: "Suggest a correction" }).click();
  await expect(page).toHaveURL(/\/en\/contribute\?site=/);
  await expect(page.getByLabel("Which record? (optional)")).not.toHaveValue("");
});

test("the mobile menu reaches every section", async ({ page, isMobile }) => {
  test.skip(!isMobile, "desktop shows the full navigation");
  await page.goto("/en");
  await page.getByLabel("Menu").click();
  await page.getByRole("link", { name: "Sources", exact: true }).first().click();
  await expect(page).toHaveURL(/\/en\/sources/);
});
