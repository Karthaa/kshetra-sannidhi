import type { MetadataRoute } from "next";
import { getSiteConfig } from "@/lib/data";
import { siteUrl } from "@/lib/meta";
import { robotsRules } from "@/lib/seo";

/** /robots.txt. Whether crawlers are welcome is decided by the database setting that marks a research preview. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const { previewMode } = await getSiteConfig();
  return robotsRules(previewMode, siteUrl);
}
