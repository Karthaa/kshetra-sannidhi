import { expect, test } from "@playwright/test";
import { readSupportConfig } from "../src/lib/support-config";
import { SUPPORT_BANK_ONLY, SUPPORT_OFF, SUPPORT_ON, TEST_BANK, TEST_UPI, audit, horizontalOverflow } from "./helpers";

const upiHref = (amount: string) =>
  `upi://pay?pa=${TEST_UPI.id}&pn=${encodeURIComponent(TEST_UPI.name)}&am=${amount}&cu=INR&tn=${encodeURIComponent("Support for Kshetra Sannidhi")}`;

const jsqrPath = require.resolve("jsqr/dist/jsQR.js");

/** Reads the QR code on the page with an independent reader and returns the text it holds. */
async function readQr(page: import("@playwright/test").Page): Promise<string | null> {
  await page.addScriptTag({ path: jsqrPath });
  return page.evaluate(async () => {
    const svg = document.querySelector("figure svg[role='img']");
    if (!svg) return null;
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    });
    const size = 640;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(image, 0, 0, size, size);
    const pixels = ctx.getImageData(0, 0, size, size);
    // @ts-expect-error jsQR is injected above
    return window.jsQR(pixels.data, size, size)?.data ?? null;
  });
}

/** The amount buttons are radio inputs drawn as cards; the reader presses the card. */
async function choose(page: import("@playwright/test").Page, label: string) {
  await page.locator("label").filter({ hasText: new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }).click();
}

test.describe("the creator and the way in", () => {
  test("the footer and the founder section lead to the support page", async ({ page }) => {
    await page.goto("/en");
    const link = page.locator("footer").getByRole("link", { name: "Buy me a coffee" });
    await expect(link).toHaveCount(1);
    // On the home page, support is asked for once, in the founder section, and never in the hero.
    await expect(page.locator("main").getByRole("link", { name: "Buy me a coffee" })).toHaveCount(1);
    await expect(page.locator("main section").first().getByRole("link", { name: "Buy me a coffee" })).toHaveCount(0);
    await expect(page.locator("main section").first().locator("img[src*='/creator/']")).toHaveCount(0);
    await link.click();
    await expect(page).toHaveURL(/\/en\/support$/);
    await expect(page.getByRole("heading", { level: 1, name: "Buy me a coffee" })).toBeVisible();
  });

  test("the About page has a small creator note that leads to the support page", async ({ page }) => {
    await page.goto("/en/about");
    const note = page.locator("section[aria-labelledby='creator']");
    await expect(note.getByRole("heading", { name: "Who makes this" })).toBeVisible();
    await expect(note).toContainText("Sreehari S Kartha");
    await expect(note).toContainText("Founder of Kshetra Sannidhi");
    await expect(note.getByRole("link", { name: "Buy me a coffee" })).toHaveAttribute("href", "/en/support");
  });

  test("the home page credits the founder and offers Buy me a coffee, below the hero", async ({ page }) => {
    await page.goto("/en");
    const section = page.locator("section[aria-labelledby='founder']");
    await expect(section.getByRole("heading", { name: "Founded by" })).toBeVisible();
    await expect(section).toContainText("Sreehari S Kartha");
    await expect(section).toContainText("Founder of Kshetra Sannidhi");
    await expect(section.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", "https://www.linkedin.com/in/sreehariskartha/");
    await expect(section.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/Karthaa");
    await expect(section.getByRole("link", { name: "Buy me a coffee" })).toHaveAttribute("href", "/en/support");
    await expect(page.locator("footer")).toContainText("Founded by Sreehari S Kartha");
  });

  for (const path of ["/en/about", "/en/support", "/ml/support"]) {
    test(`${path} shows only the name, the role, a small portrait, LinkedIn and GitHub`, async ({ page }) => {
      await page.goto(path);
      const note = page.locator("section[aria-labelledby='creator']");
      await expect(note).toContainText("Sreehari S Kartha");
      await expect(note.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", "https://www.linkedin.com/in/sreehariskartha/");
      await expect(note.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/Karthaa");
      // The email address is the project's contact address; it is on the contact page, not in the creator note.
      await expect(note.locator("a[href^='mailto:']")).toHaveCount(0);
      await expect(note.getByRole("link")).toHaveCount(path.endsWith("/about") ? 3 : 2);
      const portrait = note.locator("img");
      await expect(portrait).toHaveCount(1);
      await portrait.scrollIntoViewIfNeeded();
      await expect.poll(async () => portrait.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      const box = await portrait.boundingBox();
      expect(box!.width).toBeLessThanOrEqual(96);
      expect(box!.height).toBeLessThanOrEqual(96);
    });
  }
});

test.describe("support page with no payment details configured", () => {
  test("explains that support is not open and offers no way to pay", async ({ page }) => {
    await page.goto(`${SUPPORT_OFF}/en/support`);
    await expect(page.getByRole("heading", { level: 1, name: "Buy me a coffee" })).toBeVisible();
    await expect(page.getByText("Support is completely voluntary.")).toBeVisible();
    await expect(page.getByText("Support is not open yet")).toBeVisible();
    for (const name of ["₹51", "₹101", "₹251", "Custom amount"]) await expect(page.getByRole("radio", { name, exact: true })).toBeDisabled();
    await expect(page.locator("a[href^='upi:']")).toHaveCount(0);
    await expect(page.getByRole("img", { name: /UPI payment code/ })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Bank transfer" })).toHaveCount(0);
    await expect(page.locator("section[aria-labelledby='helps'] li")).toHaveCount(7);
    expect(await audit(page)).toEqual([]);
  });

  test("says the same in Malayalam", async ({ page }) => {
    await page.goto(`${SUPPORT_OFF}/ml/support`);
    await expect(page.locator("html")).toHaveAttribute("lang", "ml");
    await expect(page.getByRole("heading", { level: 1, name: "ഒരു കാപ്പി വാങ്ങിത്തരാമോ?" })).toBeVisible();
    await expect(page.getByText("പിന്തുണ സ്വീകരിച്ചു തുടങ്ങിയിട്ടില്ല")).toBeVisible();
    await expect(page.getByRole("radio", { name: "മറ്റൊരു തുക" })).toBeDisabled();
    await expect(page.locator("a[href^='upi:']")).toHaveCount(0);
    expect(await audit(page)).toEqual([]);
  });
});

test.describe("reading the payment configuration", () => {
  const bankEnv = { SUPPORT_BANK_ENABLED: "true", SUPPORT_BANK_ACCOUNT: TEST_BANK.account, SUPPORT_BANK_IFSC: TEST_BANK.ifsc, SUPPORT_BANK_NAME: TEST_BANK.bank };

  test("nothing configured means nothing is offered", () => {
    expect(readSupportConfig({}, "Sreehari S Kartha")).toEqual({ upi: null, bank: null });
  });

  test("the account holder is the creator unless a holder is configured", () => {
    expect(readSupportConfig(bankEnv, "Sreehari S Kartha").bank?.holder).toBe("Sreehari S Kartha");
    expect(readSupportConfig({ ...bankEnv, SUPPORT_BANK_HOLDER: TEST_BANK.holder }, "Sreehari S Kartha").bank?.holder).toBe(TEST_BANK.holder);
  });

  test("bank details stay hidden unless switched on and complete", () => {
    expect(readSupportConfig({ ...bankEnv, SUPPORT_BANK_ENABLED: "" }, "Sreehari S Kartha").bank).toBeNull();
    expect(readSupportConfig({ ...bankEnv, SUPPORT_BANK_IFSC: "NOT-AN-IFSC" }, "Sreehari S Kartha").bank).toBeNull();
    expect(readSupportConfig({ ...bankEnv, SUPPORT_BANK_ACCOUNT: "" }, "Sreehari S Kartha").bank).toBeNull();
  });
});

test.describe("support page with bank details and no UPI address", () => {
  test("says UPI is not set up, shows the bank details, and offers no UPI payment", async ({ page }) => {
    await page.goto(`${SUPPORT_BANK_ONLY}/en/support`);
    await expect(page.getByText("UPI is not set up yet")).toBeVisible();
    // It must not say that nothing can be sent, because a bank transfer can.
    await expect(page.getByText("Support is not open yet")).toHaveCount(0);
    await expect(page.getByText("nothing can be sent")).toHaveCount(0);
    for (const name of ["₹51", "₹101", "₹251", "Custom amount"]) await expect(page.getByRole("radio", { name, exact: true })).toBeDisabled();
    await expect(page.locator("a[href^='upi:']")).toHaveCount(0);
    await expect(page.getByRole("img", { name: /UPI payment code/ })).toHaveCount(0);
    const bank = page.locator("section").filter({ has: page.getByRole("heading", { name: "Bank transfer" }) }).last();
    await expect(bank).toContainText(TEST_BANK.holder);
    await expect(bank).toContainText(TEST_BANK.account);
    await expect(bank).toContainText(TEST_BANK.ifsc);
    await expect(page.getByText("No tax receipt is issued and no tax benefit is offered.")).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    expect(await audit(page)).toEqual([]);
  });

  test("says the same in Malayalam", async ({ page }) => {
    await page.goto(`${SUPPORT_BANK_ONLY}/ml/support`);
    await expect(page.getByText("UPI ഇതുവരെ ക്രമീകരിച്ചിട്ടില്ല")).toBeVisible();
    await expect(page.getByText("പിന്തുണ സ്വീകരിച്ചു തുടങ്ങിയിട്ടില്ല")).toHaveCount(0);
    await expect(page.locator("a[href^='upi:']")).toHaveCount(0);
    expect(await audit(page)).toEqual([]);
  });
});

test.describe("support page with test payment details", () => {
  test("choosing an amount prepares a UPI link and code for exactly that amount", async ({ page }) => {
    await page.goto(`${SUPPORT_ON}/en/support`);
    await expect(page.getByText("Support is not open yet")).toHaveCount(0);
    await expect(page.getByText("Choose an amount to see the payment code.")).toBeVisible();
    await expect(page.locator("a[href^='upi:']")).toHaveCount(0);

    await choose(page, "₹101");
    await expect(page.getByRole("radio", { name: "₹101", exact: true })).toBeChecked();
    await expect(page.getByRole("link", { name: "Open a UPI app to send ₹101" })).toHaveAttribute("href", upiHref("101.00"));
    await expect(page.getByRole("img", { name: "UPI payment code for ₹101" })).toBeVisible();
    await expect(page.getByText(TEST_UPI.id)).toBeVisible();
    await expect(page.getByText(TEST_UPI.name)).toBeVisible();

    // The code a phone scans must hold the same payment link as the button, nothing more and nothing less.
    expect(await readQr(page)).toBe(upiHref("101.00"));

    await choose(page, "₹251");
    await expect(page.getByRole("link", { name: "Open a UPI app to send ₹251" })).toHaveAttribute("href", upiHref("251.00"));
    expect(await readQr(page)).toBe(upiHref("251.00"));
    await expect(page.locator("a[href^='upi:']")).toHaveCount(1);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    expect(await audit(page)).toEqual([]);
  });

  test("a custom amount is checked before any payment is offered", async ({ page }) => {
    await page.goto(`${SUPPORT_ON}/en/support`);
    await choose(page, "Custom amount");
    const field = page.getByLabel("Amount in rupees");
    await expect(field).toBeVisible();
    await expect(page.locator("a[href^='upi:']")).toHaveCount(0);
    for (const bad of ["0", "12.5", "-5", "abc", "100001"]) {
      await field.fill(bad);
      await expect(page.locator("main").getByRole("alert")).toHaveText("Enter a whole amount between ₹1 and ₹1,00,000.");
      await expect(page.locator("a[href^='upi:']")).toHaveCount(0);
    }
    await field.fill("75");
    await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Open a UPI app to send ₹75" })).toHaveAttribute("href", upiHref("75.00"));
    await field.fill("100000");
    await expect(page.getByRole("link", { name: "Open a UPI app to send ₹1,00,000" })).toHaveAttribute("href", upiHref("100000.00"));
  });

  test("the page never claims that a payment was made", async ({ page }) => {
    await page.goto(`${SUPPORT_ON}/en/support`);
    await choose(page, "₹51");
    const link = page.getByRole("link", { name: "Open a UPI app to send ₹51" });
    await expect(link).toBeVisible();
    // No UPI app exists here, so following the link does nothing. The page must stay as it was.
    await link.click({ noWaitAfter: true });
    await expect(page).toHaveURL(`${SUPPORT_ON}/en/support`);
    await expect(page.getByText(/payment (was )?(received|successful|complete)|thank you for your (payment|support|contribution)/i)).toHaveCount(0);
    await expect(page.getByText("This page cannot see or confirm a payment.")).toBeVisible();
    await expect(page.getByText("This page never asks for your UPI PIN")).toBeVisible();
    await expect(page.locator("input[type='password']")).toHaveCount(0);
  });

  test("the UPI ID and the bank details can be copied", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`${SUPPORT_ON}/en/support`);
    await choose(page, "₹101");
    await page.getByRole("button", { name: "Copy UPI ID" }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(TEST_UPI.id);

    // Bank details appear here only because this test server switches them on.
    const bank = page.locator("section").filter({ has: page.getByRole("heading", { name: "Bank transfer" }) }).last();
    await expect(bank).toContainText(TEST_BANK.holder);
    await expect(bank).toContainText(TEST_BANK.ifsc);
    await bank.getByRole("button", { name: "Copy Account number" }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(TEST_BANK.account);
  });

  test("works in Malayalam", async ({ page }) => {
    await page.goto(`${SUPPORT_ON}/ml/support`);
    await choose(page, "₹101");
    await expect(page.getByRole("link", { name: "₹101 അയയ്ക്കാൻ UPI ആപ്പ് തുറക്കുക" })).toHaveAttribute("href", upiHref("101.00"));
    await expect(page.getByRole("img", { name: "₹101 അയയ്ക്കാനുള്ള UPI കോഡ്" })).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    expect(await audit(page)).toEqual([]);
  });
});
