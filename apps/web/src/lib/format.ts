import type { Locale } from "@/i18n/config";
import type { LocalText, SiteCard } from "./types";

/** Pick the text for a locale from a {lang: text} map, falling back to English. */
export function localText(english: string | null | undefined, local: LocalText | null | undefined, locale: Locale): string {
  if (locale !== "en") {
    const v = local?.[locale];
    if (v) return v;
  }
  return english ?? "";
}

/** True when `localText` had to fall back to English for a non-English locale. */
export function isFallback(local: LocalText | null | undefined, locale: Locale): boolean {
  return locale !== "en" && !local?.[locale];
}

type Named = Pick<SiteCard, "name_en" | "name_ml">;

export function siteName(site: Named, locale: Locale): { text: string; lang: Locale } {
  if (locale === "ml" && site.name_ml) return { text: site.name_ml, lang: "ml" };
  return { text: site.name_en ?? site.name_ml ?? "", lang: site.name_en ? "en" : "ml" };
}

export function otherName(site: Named, locale: Locale): { text: string; lang: Locale } | null {
  if (locale === "ml" && site.name_ml && site.name_en) return { text: site.name_en, lang: "en" };
  if (locale === "en" && site.name_ml) return { text: site.name_ml, lang: "ml" };
  return null;
}

const DIGITS = new Intl.NumberFormat("en-IN");
export function formatNumber(n: number): string {
  return DIGITS.format(n);
}

export function formatDate(iso: string, locale: Locale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(d);
}

/** The twelve Malayalam months in calendar order, Chingam first. */
export const ML_MONTHS: { key: string; en: string; ml: string }[] = [
  { key: "chingam", en: "Chingam", ml: "ചിങ്ങം" },
  { key: "kanni", en: "Kanni", ml: "കന്നി" },
  { key: "thulam", en: "Thulam", ml: "തുലാം" },
  { key: "vrischikam", en: "Vrischikam", ml: "വൃശ്ചികം" },
  { key: "dhanu", en: "Dhanu", ml: "ധനു" },
  { key: "makaram", en: "Makaram", ml: "മകരം" },
  { key: "kumbham", en: "Kumbham", ml: "കുംഭം" },
  { key: "meenam", en: "Meenam", ml: "മീനം" },
  { key: "medam", en: "Medam", ml: "മേടം" },
  { key: "edavam", en: "Edavam", ml: "ഇടവം" },
  { key: "mithunam", en: "Mithunam", ml: "മിഥുനം" },
  { key: "karkidakam", en: "Karkidakam", ml: "കർക്കടകം" },
];

/**
 * The month key for a stored month number, 1 = Chingam to 12 = Karkidakam.
 * The number is set by the research import, and only when a source's own wording names the month.
 */
export function malayalamMonthKey(n: number | null | undefined): string | null {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 12 ? ML_MONTHS[n - 1].key : null;
}

/** Lower-case words joined by hyphens, for an address. */
export function slugify(text: string): string {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function osmLink(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
}

export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
