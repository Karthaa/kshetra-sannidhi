import type { SiteCard } from "./types";

// Collections are saved filters over the records, never hand-picked lists.
// Deity groupings use only slugs from the controlled deity vocabulary.

const GODDESS = new Set(["bhagavathy", "bhadrakali", "durga", "parvathy", "devi", "kali", "saraswathy", "lakshmi", "chamundi", "annapurneshwari"]);
const VISHNU = new Set(["vishnu", "krishna", "rama", "narasimha", "vamana", "ananthapadmanabha-swamy", "parthasarathy"]);

export const collectionKeys = ["kavu", "cave", "goddess", "shiva", "vishnu"] as const;
export type CollectionKey = (typeof collectionKeys)[number];

const TEST: Record<CollectionKey, (s: SiteCard) => boolean> = {
  kavu: (s) => s.site_type === "kavu" || s.site_type === "shrine",
  cave: (s) => s.site_type === "cave_temple",
  goddess: (s) => !!s.deity_slug && GODDESS.has(s.deity_slug),
  shiva: (s) => s.deity_slug === "shiva",
  vishnu: (s) => !!s.deity_slug && VISHNU.has(s.deity_slug),
};

export function isCollectionKey(v: string | undefined): v is CollectionKey {
  return !!v && (collectionKeys as readonly string[]).includes(v);
}

export function inCollection(key: CollectionKey, site: SiteCard): boolean {
  return TEST[key](site);
}
