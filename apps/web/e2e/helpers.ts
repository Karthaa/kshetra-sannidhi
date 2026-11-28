import type { Page } from "@playwright/test";

export const locales = ["en", "ml"] as const;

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
