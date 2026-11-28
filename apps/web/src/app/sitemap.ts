import type { MetadataRoute } from "next";
import { getCoverage, getDeityFacets, getFestivals, getSiteCards, getSiteConfig } from "@/lib/data";
import { siteUrl } from "@/lib/meta";
import { sitemapEntries } from "@/lib/seo";

/** /sitemap.xml. Empty while the site is a research preview; see `sitemapEntries`. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { previewMode } = await getSiteConfig();
  if (previewMode) return sitemapEntries({ preview: true, siteUrl, sites: [], districts: [], deities: [], festivals: [] });
  const [sites, coverage, deities, festivals] = await Promise.all([getSiteCards(), getCoverage(), getDeityFacets(), getFestivals()]);
  const districtsWithRecords = new Set(sites.map((s) => s.district_slug));
  return sitemapEntries({
    preview: false,
    siteUrl,
    sites,
    districts: coverage.filter((d) => districtsWithRecords.has(d.district_slug)).map((d) => ({ slug: d.district_slug })),
    deities: deities.filter((d) => d.site_count > 0),
    festivals,
  });
}
