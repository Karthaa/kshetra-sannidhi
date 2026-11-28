import type { SiteCard } from "@/lib/types";
import { safeHttpUrl } from "@/lib/format";
import { PhotoImage } from "@/components/PhotoImage";

// Wikimedia serves thumbnails only at a fixed set of widths.
const STANDARD_WIDTHS = [330, 500, 960, 1280, 1920];

/** A responsive `srcset` for a Wikimedia Commons thumbnail address, never wider than the address we stored. */
export function commonsSources(url: string): { src: string; srcSet?: string } {
  const m = url.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/.+\/)(\d+)px-([^/]+)$/);
  if (!m) return { src: url };
  const max = Number(m[2]);
  const widths = STANDARD_WIDTHS.filter((w) => w <= max);
  if (!widths.includes(max)) widths.push(max);
  return { src: url, srcSet: widths.map((w) => `${m[1]}${w}px-${m[3]} ${w}w`).join(", ") };
}

export type PhotoFields = Pick<SiteCard, "image_url" | "image_author" | "image_licence" | "image_licence_url" | "image_source_page_url">;

/** True only when a photograph has both an author and a licence on record. Anything less is not shown. */
export function hasPhoto(site: PhotoFields): site is PhotoFields & { image_url: string; image_author: string; image_licence: string } {
  return !!(site.image_url && site.image_author && site.image_licence && safeHttpUrl(site.image_url));
}

export function creditText(site: PhotoFields): string {
  return [site.image_author, site.image_licence].filter(Boolean).join(", ");
}

/**
 * A licensed photograph. `sizes` tells the browser how wide it will be shown;
 * `eager` is for the one image at the top of a page.
 */
export function Photo({ site, alt, altLang, sizes, eager = false, className = "" }: { site: PhotoFields & { image_url: string }; alt: string; /** Set when the description is in a different language from the page. */ altLang?: string; sizes: string; eager?: boolean; className?: string }) {
  const { src, srcSet } = commonsSources(site.image_url);
  return <PhotoImage src={src} srcSet={srcSet} sizes={sizes} alt={alt} altLang={altLang} eager={eager} className={className} />;
}

/** The credit shown over a photograph: author and licence, linked to the file's page. */
export function PhotoCredit({ site, label, className = "" }: { site: PhotoFields; label: string; className?: string }) {
  const page = safeHttpUrl(site.image_source_page_url);
  const text = `${label}: ${creditText(site)}`;
  const cls = `glass-dark inline-flex max-w-full items-center rounded-md px-2.5 py-1 text-[0.78rem] leading-5 ${className}`;
  return page ? (
    <a href={page} target="_blank" rel="noopener noreferrer" className={`${cls} no-underline hover:underline`} lang="en">
      <span className="truncate">{text}</span>
    </a>
  ) : (
    <span className={cls} lang="en"><span className="truncate">{text}</span></span>
  );
}
