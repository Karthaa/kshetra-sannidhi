export const locales = ["en", "ml"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export const localeNames: Record<Locale, string> = {
  en: "English",
  ml: "മലയാളം",
};

/** Short forms for places with very little room, such as a phone header. */
export const localeShortNames: Record<Locale, string> = {
  en: "EN",
  ml: "മല",
};

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
