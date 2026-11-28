import type { Page } from "@playwright/test";

export const locales = ["en", "ml"] as const;

/** Console errors worth failing on. Map tiles come from a third party and may be blocked where tests run. */
export function watchConsole(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const where = m.location().url ?? "";
    if (where.includes("tile.openstreetmap.org")) return;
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
