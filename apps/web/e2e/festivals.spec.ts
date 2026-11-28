import { expect, test } from "@playwright/test";
import { FESTIVAL, FESTIVAL_NO_TIMING } from "./helpers";

test("festivals are grouped by the Malayalam month their source names", async ({ page }) => {
  await page.goto("/en/festivals");
  const kumbham = page.locator("#kumbham");
  await expect(kumbham.getByRole("heading", { level: 3 })).toContainText("Kumbham");
  await expect(kumbham.getByRole("link", { name: "Attukal Pongala" })).toBeVisible();
  // A festival whose source names no month is listed apart, never placed in a month by guesswork.
  // More than one temple records the Thrissur Pooram, so the entry is found by its own address.
  const other = page.locator("section[aria-labelledby='other-timing']");
  await expect(other.locator(`a[href$="/festivals/${FESTIVAL_NO_TIMING}"]`)).toBeVisible();
  await expect(page.locator(`section[aria-labelledby='by-month'] a[href$="/festivals/${FESTIVAL_NO_TIMING}"]`)).toHaveCount(0);
});

test("the festival list can be narrowed to one district and widened again", async ({ page }) => {
  await page.goto("/en/festivals");
  // The list streams in after the page shell, so wait for it before counting.
  await expect(page.locator("#other-timing")).toBeVisible();
  const all = await page.locator("main li h3 a, main li h4 a").count();
  await page.locator("#festival-district").selectOption("thrissur");
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page).toHaveURL(/\/en\/festivals\?district=thrissur$/);
  await expect(page.locator("main").getByText(/^\d+ festivals? recorded in Thrissur$/)).toBeVisible();
  await expect(page.locator("#other-timing")).toBeVisible();
  const shown = await page.locator("main li h3 a, main li h4 a").count();
  expect(shown).toBeGreaterThan(0);
  expect(shown).toBeLessThan(all);
  // Every festival left on the page is at a place in that district.
  const districts = await page.locator("main li:has(h3 a, h4 a) p:last-child").allInnerTexts();
  expect(districts.length).toBe(shown);
  for (const line of districts) expect(line).toMatch(/, Thrissur$/);
  await page.locator("main").getByRole("link", { name: "All districts" }).click();
  await expect(page).toHaveURL(/\/en\/festivals$/);
  await expect(page.locator("main li h3 a, main li h4 a")).toHaveCount(all);
});

test("a district with no recorded festival is not offered, and an unknown one falls back to all", async ({ page }) => {
  await page.goto("/en/festivals?district=no-such-district");
  await expect(page.locator("main")).toContainText("No festivals are recorded for that district yet, so all districts are shown.");
  await expect(page.locator("#festival-district")).toHaveValue("");
});

test("a festival page shows the timing as its source words it, and no date of our own", async ({ page }) => {
  await page.goto("/en/festivals");
  await page.locator("#kumbham").getByRole("link", { name: "Attukal Pongala" }).click();
  await expect(page).toHaveURL(new RegExp(`/en/festivals/${FESTIVAL}$`));
  await expect(page.getByRole("heading", { level: 1, name: "Attukal Pongala" })).toBeVisible();
  const main = page.locator("main");
  await expect(main.getByText("Source documented", { exact: true })).toBeVisible();
  const when = page.locator("section[aria-labelledby='when']");
  await expect(when).toContainText("Malayalam month of Kumbham");
  await expect(when).toContainText("Named in the source's wording.");
  await expect(when).toContainText("The record holds no date confirmed with the temple for any year.");
  const where = page.locator("section[aria-labelledby='where']");
  await expect(where.getByRole("link", { name: "Attukal Bhagavathy Temple" })).toHaveAttribute("href", "/en/temples/attukal-bhagavathy-temple-thiruvananthapuram");
  await expect(where.getByRole("link", { name: "Thiruvananthapuram" })).toHaveAttribute("href", "/en/districts/thiruvananthapuram");
  // The source is named and linked, and the page says what has not been recorded.
  const source = page.locator("section[aria-labelledby='source']");
  await expect(source.getByRole("link").first()).toHaveAttribute("href", /^https:\/\//);
  await expect(source).toContainText("Reliability:");
  await expect(page.locator("section[aria-labelledby='gaps']")).toContainText("not yet recorded here");
  await expect(page.locator("section[aria-labelledby='same-month']").getByRole("heading", { level: 2 })).toHaveText("Also in Kumbham");
});

test("a festival whose source gives no timing says so plainly", async ({ page }) => {
  await page.goto(`/en/festivals/${FESTIVAL_NO_TIMING}`);
  const when = page.locator("section[aria-labelledby='when']");
  await expect(when).toContainText("The source gives no timing.");
  await expect(when).toContainText("The source names no Malayalam month.");
  await expect(page.locator("main")).not.toContainText("Not stated on the fetched page");
});

test("a festival page that does not exist is a real not-found page", async ({ page }) => {
  const response = await page.goto("/en/festivals/no-such-festival");
  expect(response?.status()).toBe(404);
});

test("the festival page reads in Malayalam and keeps the source's wording in its own language", async ({ page }) => {
  await page.goto(`/ml/festivals/${FESTIVAL}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ആറ്റുകാൽ പൊങ്കാല");
  const when = page.locator("section[aria-labelledby='when']");
  await expect(when.getByRole("heading", { level: 2 })).toHaveText("നടക്കുന്ന സമയം");
  await expect(when).toContainText("കുംഭം");
  await expect(when.locator("[lang='en']", { hasText: "Malayalam month of Kumbham" })).toBeVisible();
  await expect(page.locator('a[hreflang="en"]').first()).toHaveAttribute("href", `/en/festivals/${FESTIVAL}`);
});

test("a temple page links each of its festivals to the festival's page", async ({ page }) => {
  await page.goto("/en/temples/attukal-bhagavathy-temple-thiruvananthapuram");
  await page.locator("section[aria-labelledby='festivals']").getByRole("link", { name: "Attukal Pongala", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/en/festivals/${FESTIVAL}$`));
});
