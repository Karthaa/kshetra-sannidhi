import { locales } from "@/i18n/config";

/** The same page in each language, for `<link rel="alternate" hreflang>`. `path` starts with "/" or is empty for the home page. */
export function languageAlternates(path: string) {
  return { languages: Object.fromEntries(locales.map((l) => [l, `/${l}${path}`])) };
}
