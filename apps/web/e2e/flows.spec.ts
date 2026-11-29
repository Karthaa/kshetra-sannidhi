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

test("searching from the home page opens the search page with matching records", async ({ page }) => {
  await page.goto("/en");
  const box = page.locator("main").getByRole("combobox").first();
  await box.fill("Bhagavathy");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/en\/search\?q=Bhagavathy/);
  await expect(page.locator("article").first()).toBeVisible();
  const names = await page.locator("article h3").allInnerTexts();
  expect(names.length).toBeGreaterThan(0);
  expect(names.some((n) => /bhagavath/i.test(n))).toBe(true);
});

test("the search page groups what it finds into temples, festivals, deities and districts", async ({ page }) => {
  await page.goto("/en/search?q=Bhagavathy");
  await expect(page.getByText(/^\d+ results for “Bhagavathy”$/)).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Temples and sacred places" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Deities" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Kinds of result" })).toBeVisible();

  await page.goto("/en/search?q=Thrissur");
  await expect(page.getByRole("heading", { level: 2, name: "Districts" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Festivals" })).toBeVisible();
});

test("a festival is found by name and leads to its own page", async ({ page }) => {
  // A word that only sits inside a longer name ("puram" in a district) is not offered as a match.
  await page.goto("/en/search?q=pooram");
  await expect(page.locator("section[aria-labelledby='found-festival']")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Districts" })).toHaveCount(0);
  // More than one temple records the Thrissur Pooram, so the result is picked by the place it is at.
  await page.goto("/en/search?q=thrissur+pooram");
  const result = page.locator("section[aria-labelledby='found-festival'] li").filter({ hasText: "Vadakkumnathan Temple" });
  await expect(result.getByRole("heading", { level: 3, name: "Thrissur Pooram" })).toBeVisible();
  await result.getByRole("link", { name: "Thrissur Pooram" }).click();
  await expect(page).toHaveURL(/\/en\/festivals\/thrissur-pooram-vadakkumnathan-temple-thrissur$/);
  await expect(page.getByRole("heading", { level: 1, name: "Thrissur Pooram" })).toBeVisible();
});

test("a small spelling difference still finds the place", async ({ page }) => {
  for (const [typed, found] of [["Etumanur", /Ettumanoor/], ["Chotanikara", /Chottanikkara/], ["Padmanabaswamy", /Padmanabhaswamy/]] as const) {
    await page.goto(`/en/search?q=${typed}`);
    await expect(page.locator("article h3").first()).toHaveText(found);
  }
});

test("choosing one kind of result narrows the page and keeps the words searched", async ({ page }) => {
  await page.goto("/en/search?q=Bhagavathy");
  await page.getByRole("navigation", { name: "Kinds of result" }).getByRole("link", { name: /Deities/ }).click();
  await expect(page).toHaveURL(/q=Bhagavathy&kind=deity/);
  await expect(page.getByRole("heading", { level: 2, name: "Deities" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Temples and sacred places" })).toHaveCount(0);
  await expect(page.locator("main").getByRole("combobox").first()).toHaveValue("Bhagavathy");
});

test("the search page works in Malayalam", async ({ page }) => {
  await page.goto("/ml/search?q=" + encodeURIComponent("ഭഗവതി"));
  await expect(page.getByRole("heading", { level: 1, name: "തിരയൽ" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "ക്ഷേത്രങ്ങളും പുണ്യസ്ഥലങ്ങളും" })).toBeVisible();
  await expect(page.locator("article").first()).toBeVisible();
});

test("the search page explains itself when empty and when nothing matches", async ({ page }) => {
  await page.goto("/en/search");
  await expect(page.getByRole("heading", { name: "What are you looking for?" })).toBeVisible();
  await page.goto("/en/search?q=zzzzqqqqxxxx");
  await expect(page.getByText("Nothing matches “zzzzqqqqxxxx” yet.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nothing matches yet." })).toBeVisible();
  await expect(page.locator("article")).toHaveCount(0);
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

test("a long list is split into pages that can be stepped through or jumped to", async ({ page }) => {
  await page.goto("/en/temples?sort=sources");
  const nav = page.getByRole("navigation", { name: "Pages" });
  await expect(nav.getByRole("link", { name: "Page 1", exact: true })).toHaveAttribute("aria-current", "page");
  // The first page has nothing before it, so "Previous" is not a link there.
  await expect(nav.getByRole("link", { name: "Previous" })).toHaveCount(0);
  // The row of page numbers stays inside the screen, and everything in it is large enough to tap.
  const sizes = await nav.getByRole("link").evaluateAll((links) => links.map((a) => { const r = a.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), right: r.right }; }));
  const screen = page.viewportSize()!.width;
  expect(sizes.length).toBeGreaterThan(2);
  for (const s of sizes) {
    expect(Math.min(s.w, s.h)).toBeGreaterThanOrEqual(44);
    expect(s.right).toBeLessThanOrEqual(screen);
  }
  // Stepping forward keeps the chosen order.
  await nav.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL(/[?&]page=2(&|$)/);
  await expect(page).toHaveURL(/[?&]sort=sources(&|$)/);
  await expect(nav.getByRole("link", { name: "Page 2", exact: true })).toHaveAttribute("aria-current", "page");
  // The last page is always one tap away, and it has nothing after it.
  const last = (await nav.locator("ol a").last().textContent())?.trim();
  expect(Number(last)).toBeGreaterThan(3);
  await nav.getByRole("link", { name: `Page ${last}`, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`[?&]page=${last}(&|$)`));
  await expect(nav.getByRole("link", { name: `Page ${last}`, exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Next" })).toHaveCount(0);
  await expect(page.locator("article h3 a").first()).toBeVisible();
  // So is the first, and its address carries no page number.
  await nav.getByRole("link", { name: "Page 1", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/temples\?sort=sources$/);
});

test("the language switch keeps the reader on the same page and filters", async ({ page, isMobile }) => {
  await page.goto("/en/temples?district=kannur");
  const other = page.getByRole("navigation", { name: "Language", exact: true }).getByRole("link", { name: "മലയാളം" });
  // The filters join the link once the browser has read the address; before that it leads to the same page without them.
  await expect(other).toHaveAttribute("href", "/ml/temples?district=kannur");
  await other.click();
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

test("the contribute form offers every guided path and explains each one", async ({ page }) => {
  await page.goto("/en/contribute");
  const paths = page.getByRole("group", { name: "Kind of contribution" });
  const names = ["A place we have not recorded", "A correction", "Something out of date", "Historical information", "A ritual or tradition", "A story or legend", "A source", "A photograph", "Something else about a recorded place"];
  for (const name of names) await expect(paths.getByText(name, { exact: true })).toBeVisible();
  await expect(paths.getByRole("radio")).toHaveCount(names.length);
  await paths.getByText("A story or legend", { exact: true }).click();
  await expect(page.locator("label[for='message']")).toContainText("labelled as tradition, not as history");
  await paths.getByText("Historical information", { exact: true }).click();
  await expect(page.locator("label[for='message']")).toContainText("History needs a source we can read");
  // A photograph is the one path that asks for a statement of rights.
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await paths.getByText("A photograph", { exact: true }).click();
  await expect(page.getByRole("checkbox", { name: /I took this photograph/ })).toBeVisible();
});

test("a contribution is stored once and the sender is given a reference number", async ({ page, isMobile }) => {
  test.skip(process.env.KS_TEST_WRITE !== "1" || isMobile, "set KS_TEST_WRITE=1 to store one marked test row on staging (desktop project only)");
  await page.goto("/en/contribute?topic=story");
  await page.getByLabel("What should we know?").fill("[automated test] Checking that the contribution form gives a reference number. Safe to delete.");
  await page.getByRole("button", { name: "Send to the editors" }).click();
  const done = page.locator("main [role='status']").filter({ hasText: "Your reference number" });
  await expect(done).toBeVisible();
  // The form is long; the confirmation and its number must be brought into view, not left above the screen.
  await expect(done.locator("[lang='en']", { hasText: /^KS-[0-9A-F]{5}-[0-9A-F]{5}$/ })).toBeInViewport();
  await expect(done.getByRole("heading", { level: 2 })).toBeInViewport();
  await expect(done).toContainText("Nothing is published automatically.");
  await expect(done.getByRole("button", { name: "Copy the reference number" })).toBeVisible();
});

test("the contribute form preselects the record it was opened from", async ({ page }) => {
  const path = await firstRecordPath(page, "en");
  await page.goto(path);
  await page.getByRole("link", { name: "Suggest a correction" }).first().click();
  await expect(page).toHaveURL(/\/en\/contribute\?site=/);
  await expect(page.getByLabel("Which record? (optional)")).not.toHaveValue("");
});

for (const locale of ["en", "ml"] as const) {
  test(`${locale}: a record offers ways to add to it, each opening the form with that place and kind already chosen`, async ({ page }) => {
    const path = await firstRecordPath(page, locale);
    await page.goto(path);
    const name = (await page.locator("main h1").first().innerText()).trim();
    const add = page.getByRole("region", { name: locale === "en" ? "Know more about this place?" : "ഈ സ്ഥലത്തെക്കുറിച്ച് കൂടുതൽ അറിയാമോ?" });
    await expect(add.getByRole("link")).toHaveCount(6);
    const story = add.getByRole("link").nth(2); // history, ritual, story, source, photograph, something else
    if (locale === "en") await expect(story).toHaveText("A story or legend");
    await story.click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/contribute\\?site=[^&]+&topic=story$`));
    // The place is named above the form, links back to the record, and is chosen in the form.
    const banner = page.getByText(locale === "en" ? "You are adding to" : "നിങ്ങൾ ചേർക്കുന്നത് ഇതിലേക്ക്").locator("..");
    await expect(banner.getByRole("link")).toHaveAttribute("href", path);
    await expect(banner.getByRole("link")).toContainText(name);
    await expect(page.locator("#site_id")).not.toHaveValue("");
    expect(await page.locator("#site_id option:checked").innerText()).toContain(name);
    await expect(page.locator('input[name="topic"][value="story"]')).toBeChecked();
  });
}

test("without a place, the contribute form names none and chooses none", async ({ page }) => {
  await page.goto("/en/contribute?site=no-such-place");
  await expect(page.getByText("You are adding to")).toHaveCount(0);
  await expect(page.locator("#site_id")).toHaveValue("");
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
