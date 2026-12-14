import type { MetadataRoute } from "next";

// What search engines are told. These are plain functions of their inputs, so the rule
// "a research preview is never offered for indexing" can be tested without a live site.

const LOCALES = ["en", "ml"] as const;

/** Pages that exist once, whatever the data holds. Search results and the support page are left out on purpose. */
export const STATIC_PATHS = [
  "", "/explore", "/temples", "/districts", "/deities", "/festivals", "/calendar", "/calendar/pirannal", "/heritage", "/stories", "/traditions",
  "/sources", "/map", "/listed", "/about", "/project", "/about/methodology", "/about/policies", "/about/contact", "/contribute",
];

export interface SitemapInput {
  /** True while the site shows records no human has reviewed. */
  preview: boolean;
  siteUrl: string;
  /** Records the public can see. Row level security in the database decides which those are. */
  sites: { slug: string; updated_at?: string | null }[];
  /** Only districts and deities that have at least one visible record: an empty list page is not worth indexing. */
  districts: { slug: string }[];
  deities: { slug: string }[];
  festivals: { slug: string }[];
}

/** robots.txt. In a research preview every crawler is asked to stay out, and no sitemap is offered. */
export function robotsRules(preview: boolean, siteUrl: string): MetadataRoute.Robots {
  if (preview) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return { rules: [{ userAgent: "*", allow: "/" }], sitemap: `${siteUrl}/sitemap.xml` };
}

/** The sitemap. Empty in a research preview. Otherwise each page once per language, with its counterpart in the other language. */
export function sitemapEntries({ preview, siteUrl, sites, districts, deities, festivals }: SitemapInput): MetadataRoute.Sitemap {
  if (preview) return [];
  const pages: { path: string; lastModified?: string }[] = [
    ...STATIC_PATHS.map((path) => ({ path })),
    ...districts.map((d) => ({ path: `/districts/${d.slug}` })),
    ...deities.map((d) => ({ path: `/deities/${d.slug}` })),
    ...sites.map((s) => ({ path: `/temples/${s.slug}`, lastModified: s.updated_at ?? undefined })),
    ...festivals.map((f) => ({ path: `/festivals/${f.slug}` })),
  ];
  return pages.flatMap(({ path, lastModified }) =>
    LOCALES.map((locale) => ({
      url: `${siteUrl}/${locale}${path}`,
      ...(lastModified ? { lastModified } : {}),
      alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `${siteUrl}/${l}${path}`])) },
    })),
  );
}
