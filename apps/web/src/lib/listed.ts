import data from "@/data/osm-listed.json";
import type { Locale } from "@/i18n/config";

/**
 * Places of worship that OpenStreetMap lists in Kerala and this site has not documented. Built by
 * scripts/build_osm_listed.py from a public extract; a name and a position are what OpenStreetMap's
 * volunteers recorded, and nothing here has been checked. © OpenStreetMap contributors, ODbL 1.0.
 */
export interface ListedPlace {
  id: string;
  en: string | null;
  ml: string | null;
  lat: number;
  lng: number;
  d: string;
}

export interface ListedMeta {
  source: string;
  licence: string;
  licence_url: string;
  attribution: string;
  fetched_on: string;
  counts: { elements: number; no_name: number; generic_name: number; duplicates: number; documented_here: number; listed: number };
  by_district: Record<string, number>;
  documented_here: { id: string; slug: string }[];
}

const LISTED = data as { meta: ListedMeta; places: ListedPlace[] };

export const listedMeta: ListedMeta = LISTED.meta;
export const listedPlaces: readonly ListedPlace[] = LISTED.places;

const ID = /^[nwr][0-9]{1,12}$/;

export function listedById(id: string | undefined): ListedPlace | undefined {
  if (!id || !ID.test(id)) return undefined;
  return listedPlaces.find((p) => p.id === id);
}

/** The address of the place on openstreetmap.org. */
export function osmUrl(id: string): string {
  const kind = { n: "node", w: "way", r: "relation" }[id[0] as "n" | "w" | "r"];
  return `https://www.openstreetmap.org/${kind}/${id.slice(1)}`;
}

/** "node/123" and the like: how OpenStreetMap itself names a feature. */
export function osmRef(id: string): string {
  return osmUrl(id).replace("https://www.openstreetmap.org/", "");
}

/** The name to show first in this language, and the other script's name beside it when there is one. */
export function listedName(p: ListedPlace, locale: Locale): { text: string; lang: Locale; other: { text: string; lang: Locale } | null } {
  const ml = p.ml ? { text: p.ml, lang: "ml" as const } : null;
  const en = p.en ? { text: p.en, lang: "en" as const } : null;
  const [first, second] = locale === "ml" ? [ml ?? en, ml ? en : null] : [en ?? ml, en ? ml : null];
  return { ...(first as { text: string; lang: Locale }), other: second };
}

function fold(s: string): string {
  return s.normalize("NFC").toLocaleLowerCase("en").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

export function searchListed({ q, district }: { q?: string; district?: string }): ListedPlace[] {
  const words = q ? fold(q).split(" ").filter(Boolean) : [];
  return listedPlaces.filter((p) => {
    if (district && p.d !== district) return false;
    if (!words.length) return true;
    const hay = fold(`${p.en ?? ""} ${p.ml ?? ""}`);
    return words.every((w) => hay.includes(w));
  });
}
