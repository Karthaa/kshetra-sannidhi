import type { Metadata } from "next";
import { getDictionary } from "@/i18n";
import { defaultLocale, locales, type Locale } from "@/i18n/config";

/** The public address of this deployment. Canonical links, the sitemap and shared links are built on it. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

/** The full address of a page. `path` starts with "/" or is empty for the home page. */
export function absoluteUrl(locale: Locale, path: string) {
  return `${siteUrl}/${locale}${path}`;
}

/**
 * The same page in each language, for `<link rel="alternate" hreflang>`, with the page's own
 * address as the canonical one. A filtered or searched view points back to the plain page,
 * so a search engine never treats one list as many.
 */
export function languageAlternates(path: string, locale?: Locale) {
  return {
    ...(locale ? { canonical: `/${locale}${path}` } : {}),
    languages: { ...Object.fromEntries(locales.map((l) => [l, `/${l}${path}`])), "x-default": `/${defaultLocale}${path}` },
  };
}

/**
 * Everything a page declares about itself: title, description, canonical address, language
 * alternates and the text of a link preview (WhatsApp, and other apps that read Open Graph).
 *
 * A preview carries text only. A photograph is left out on purpose: its licence asks for a
 * credit, and a link preview has nowhere to show one.
 */
export function pageMeta(locale: Locale, path: string, { title, description }: { title: string; description?: string }): Metadata {
  const brand = getDictionary(locale).brand.name;
  return {
    title,
    description,
    alternates: languageAlternates(path, locale),
    openGraph: {
      title,
      description,
      url: `/${locale}${path}`,
      siteName: brand,
      type: "website",
      locale: locale === "ml" ? "ml_IN" : "en_IN",
      alternateLocale: locales.filter((l) => l !== locale).map((l) => (l === "ml" ? "ml_IN" : "en_IN")),
    },
    twitter: { card: "summary", title, description },
  };
}
