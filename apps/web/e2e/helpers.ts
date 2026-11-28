import type { Page } from "@playwright/test";

export const locales = ["en", "ml"] as const;

/** A festival whose source names a Malayalam month, and one whose source gives no timing at all. */
export const FESTIVAL = "attukal-pongala-attukal-bhagavathy-temple-thiruvananthapuram";
export const FESTIVAL_NO_TIMING = "thrissur-pooram-vadakkumnathan-temple-thrissur";

/** The widths the design is checked at, from the smallest phone to a wide desktop. */
export const widths = [320, 360, 375, 390, 430, 768, 1024, 1280, 1440] as const;

/** Hosts we do not run: map tiles and photographs. They may be blocked or limit requests where tests run. */
const THIRD_PARTY = ["tile.openstreetmap.org", "upload.wikimedia.org"];

/** Console errors worth failing on. */
export function watchConsole(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const where = m.location().url ?? "";
    if (THIRD_PARTY.some((host) => where.includes(host))) return;
    errors.push(m.text());
  });
  return errors;
}

/**
 * Waits until the whole page is on screen. The server sends some pages in parts, and the browser puts
 * the later parts in place a moment after the page reports that it has loaded, so a measurement taken
 * straight away can see a page without its list. React keeps a part that has arrived but is not yet
 * shown in a hidden <div id="S:…"> and marks where it will go with a <template id="B:…">. Both are
 * gone once every part is in place. Tests that find things by role or text wait on their own.
 */
export async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => !document.querySelector('div[hidden][id^="S:"], template[id^="B:"]'));
  await page.evaluate(() => document.fonts.ready);
}

export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

/** Slug of the first record on the list page, so tests do not depend on particular data. */
export async function firstRecordPath(page: Page, locale: string): Promise<string> {
  await page.goto(`/${locale}/temples`);
  const href = await page.locator("article h3 a").first().getAttribute("href");
  if (!href) throw new Error("no records are listed");
  return href;
}

/** The first listed record that has a licensed photograph, or null when none has one yet. */
export async function firstPhotoRecordPath(page: Page, locale: string): Promise<string | null> {
  await page.goto(`/${locale}/temples`);
  return page.locator("article:has(img) h3 a").first().getAttribute("href", { timeout: 3000 }).catch(() => null);
}

/** The filters sit behind a "Filters" control until the reader asks for them. */
export async function openFilters(page: Page, label: string): Promise<void> {
  const summary = page.locator("form details > summary", { hasText: label });
  if (!(await summary.locator("xpath=..").evaluate((d) => (d as HTMLDetailsElement).open))) await summary.click();
}

const axePath = require.resolve("axe-core/axe.min.js");

export interface AxeViolation {
  id: string;
  impact: string | null;
  help: string;
  nodes: { target: string[] }[];
}

/** Runs axe on the page as it stands and returns what it finds against WCAG 2.2 A and AA. */
export async function audit(page: Page): Promise<AxeViolation[]> {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    // @ts-expect-error axe is injected above
    const result = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return result.violations.map((v: AxeViolation) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map((n) => ({ target: n.target })) }));
  });
}

/**
 * The support page is checked under two configurations, each on its own copy of the server
 * (see playwright.config.ts). The payment details there are made up and exist only for the tests.
 */
export const SUPPORT_OFF = process.env.E2E_SUPPORT_OFF_URL || "http://localhost:3101";
export const SUPPORT_ON = process.env.E2E_SUPPORT_ON_URL || "http://localhost:3102";
/** A third copy with the made-up bank details and no UPI address: the state between the two. */
export const SUPPORT_BANK_ONLY = "http://localhost:3103";
export const TEST_UPI = { id: "kshetra.test@invalid", name: "Test Payee" };
export const TEST_BANK = { holder: "Test Holder", account: "000000000000", ifsc: "TEST0000000", bank: "Test Bank", branch: "Testville" };
