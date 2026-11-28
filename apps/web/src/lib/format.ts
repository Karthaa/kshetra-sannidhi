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

/** Malayalam calendar months in order, with spellings sources commonly use. */
export const ML_MONTHS: { key: string; en: string; ml: string; match: RegExp }[] = [
  { key: "chingam", en: "Chingam", ml: "ചിങ്ങം", match: /ch?ing[au]m|ചിങ്ങ/i },
  { key: "kanni", en: "Kanni", ml: "കന്നി", match: /\bkanni\b|കന്നി/i },
  { key: "thulam", en: "Thulam", ml: "തുലാം", match: /th?ulam|തുലാ/i },
  { key: "vrischikam", en: "Vrischikam", ml: "വൃശ്ചികം", match: /vr[iu]s?ch?[iu]?[ck]+[ah]?m|വൃശ്ചിക/i },
  { key: "dhanu", en: "Dhanu", ml: "ധനു", match: /dhanu|ധനു/i },
  { key: "makaram", en: "Makaram", ml: "മകരം", match: /makara|മകര/i },
  { key: "kumbham", en: "Kumbham", ml: "കുംഭം", match: /kumbh?am|കുംഭ/i },
  { key: "meenam", en: "Meenam", ml: "മീനം", match: /meenam|minam|മീന/i },
  { key: "medam", en: "Medam", ml: "മേടം", match: /med[ah]+m|മേട/i },
  { key: "edavam", en: "Edavam", ml: "ഇടവം", match: /[ei]dava|ഇടവ/i },
  { key: "mithunam", en: "Mithunam", ml: "മിഥുനം", match: /mith?unam|മിഥുന/i },
  { key: "karkidakam", en: "Karkidakam", ml: "കർക്കടകം", match: /kark[ia]dakam|കർക്ക[ിട]/i },
];

/** First Malayalam month named in a source's timing text, if any. */
export function malayalamMonthOf(timing: string | null | undefined): string | null {
  if (!timing) return null;
  let best: { key: string; index: number } | null = null;
  for (const m of ML_MONTHS) {
    const found = timing.search(m.match);
    if (found >= 0 && (best === null || found < best.index)) best = { key: m.key, index: found };
  }
  return best?.key ?? null;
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
