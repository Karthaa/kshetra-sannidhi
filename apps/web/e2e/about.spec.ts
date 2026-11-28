import { expect, test } from "@playwright/test";

test.describe("contact, methodology and the footer", () => {
  test("the contact page sends corrections to the form and gives one address for everything else", async ({ page }) => {
    await page.goto("/en/about/contact");
    await expect(page.getByRole("heading", { level: 1, name: "Contact" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open the contribution form" })).toHaveAttribute("href", "/en/contribute");
    for (const name of ["General enquiries", "Technical problems", "Feedback", "Collaboration", "Volunteering", "Research"]) {
      await expect(page.getByRole("heading", { level: 3, name, exact: true })).toBeVisible();
    }
    // One email address, shown as text that can be read and copied. No telephone number and no postal address is offered.
    const mail = page.locator("main a[href^='mailto:']");
    await expect(mail).toHaveCount(1);
    const address = ((await mail.getAttribute("href")) ?? "").replace("mailto:", "");
    expect(address).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]+$/);
    await expect(mail).toHaveText(address);
    await expect(page.getByRole("button", { name: "Copy the email address" })).toBeVisible();
    await expect(page.locator("main a[href^='tel:']")).toHaveCount(0);
    await expect(page.locator("main")).toContainText("no promised reply time");
    await expect(page.locator("main")).toContainText("claims no affiliation");
  });

  test("the contact page reads in Malayalam", async ({ page }) => {
    await page.goto("/ml/about/contact");
    await expect(page.locator("html")).toHaveAttribute("lang", "ml");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ബന്ധപ്പെടാൻ");
    await expect(page.locator("main a[href^='mailto:']")).toHaveCount(1);
    await expect(page.getByRole("link", { name: "സംഭാവനാ ഫോം തുറക്കുക" })).toHaveAttribute("href", "/ml/contribute");
  });

  test("the methodology page states how sources, contributions, publication and limits are handled", async ({ page }) => {
    await page.goto("/en/about/methodology");
    for (const name of ["When sources disagree", "What is published, and when", "How a contribution is handled", "Community guidelines", "Update history", "Limits of this record"]) {
      await expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
    }
    // It must not claim more than is true of the record today.
    await expect(page.locator("#limits")).toContainText("No human editor has reviewed them yet");
    await expect(page.locator("#limits")).toContainText("It does not mean we checked it independently");
    await expect(page.locator("#contributions").getByRole("link", { name: "Read the corrections policy" })).toHaveAttribute("href", "/en/about/policies#corrections");
    // The source registry is one step away.
    await expect(page.locator("#which-sources a[href='/en/sources']")).toBeVisible();
  });

  test("the methodology page opens by saying what has not been reviewed", async ({ page }) => {
    await page.goto("/en/about/methodology");
    const today = page.locator("#today");
    await expect(today.getByRole("heading", { level: 2, name: "Where the record stands today" })).toBeVisible();
    await expect(today).toContainText("No record has received human editorial verification yet");
    await expect(today).toContainText("No Malayalam content has received native-speaker review");
    await expect(today).toContainText("Only a human reviewer can mark a statement Verified");
    // It comes before every other section of the page.
    expect(await page.locator("main section[id]").first().getAttribute("id")).toBe("today");

    await page.goto("/ml/about/methodology");
    await expect(page.locator("#today")).toContainText("മനുഷ്യ എഡിറ്ററുടെ പരിശോധന ലഭിച്ചിട്ടില്ല");
    await expect(page.locator("#today")).toContainText("മലയാളം മാതൃഭാഷയായ ഒരാൾ ഇതുവരെ പരിശോധിച്ചിട്ടില്ല");
  });

  test("the policies page points to the contact page", async ({ page }) => {
    await page.goto("/en/about/policies");
    await page.locator("#contact").getByRole("link", { name: "Open the contact page" }).click();
    await expect(page).toHaveURL(/\/en\/about\/contact$/);
  });

  test("the footer reaches contact, corrections, the policies and the other language from any page", async ({ page }) => {
    await page.goto("/en/festivals");
    const footer = page.locator("footer");
    const expected: [string, string][] = [
      ["Contact", "/en/about/contact"],
      ["Send a correction", "/en/contribute?topic=correction"],
      ["Editorial standards", "/en/about/policies#editorial"],
      ["Privacy", "/en/about/policies#privacy"],
      ["Terms of use", "/en/about/policies#terms"],
      ["Districts", "/en/districts"],
      ["Methodology", "/en/about/methodology"],
      ["Sources", "/en/sources"],
      ["Contribute", "/en/contribute"],
    ];
    for (const [name, href] of expected) {
      await expect(footer.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
    }
    // Language access: the same page, in Malayalam.
    const other = footer.getByRole("navigation", { name: "This page in another language" }).getByRole("link");
    await expect(other).toHaveCount(1);
    await expect(other).toHaveAttribute("href", "/ml/festivals");
    await expect(other).toHaveAttribute("lang", "ml");
  });

  test("a correction started from the footer opens the form on the correction path", async ({ page }) => {
    await page.goto("/en/about");
    await page.locator("footer").getByRole("link", { name: "Send a correction", exact: true }).click();
    await expect(page).toHaveURL(/\/en\/contribute\?topic=correction$/);
    await expect(page.locator("input[type=radio][name=topic][value=correction]")).toBeChecked();
  });

  test("each policy link in the footer lands on its own section", async ({ page }) => {
    await page.goto("/en");
    await page.locator("footer").getByRole("link", { name: "Privacy", exact: true }).click();
    await expect(page).toHaveURL(/\/en\/about\/policies#privacy$/);
    await expect(page.locator("#privacy")).toBeInViewport();
  });

  test("the About menu lists the contact page", async ({ page, isMobile }) => {
    await page.goto("/en");
    if (isMobile) {
      await page.getByRole("button", { name: "Menu", exact: true }).click();
      await page.getByRole("dialog").getByRole("link", { name: "Contact", exact: true }).click();
    } else {
      const nav = page.locator("header").getByRole("navigation").first();
      await nav.getByRole("button", { name: "About", exact: true }).click();
      await nav.getByRole("link", { name: /^Contact/ }).click();
    }
    await expect(page).toHaveURL(/\/en\/about\/contact$/);
  });
});
