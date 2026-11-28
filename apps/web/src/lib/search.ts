import type { SiteType } from "./types";

// Suggestion matching, shared by the server (to build the index) and the
// browser (to rank it). Spelling of Malayalam names in Latin letters varies
// a great deal (Guruvayur, Guruvayoor; Sree, Sri, Shri), so matching works on
// a "skeleton" that folds those variants together and then allows a small typo.

export interface SearchEntry {
  kind: "site" | "district" | "deity" | "festival";
  /** The record, district or deity address; for a festival, an id that is unique in the index. */
  slug: string;
  /** For a festival: the record it is observed at. */
  siteSlug?: string;
  en: string;
  ml: string | null;
  /** Where a place is: locality and district. */
  whereEn?: string;
  whereMl?: string;
  type?: SiteType;
  /** Recorded places, for districts and deities. */
  count?: number;
  /** Other names and the locality, matched but not shown. */
  also?: string[];
}

export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/[​-‍]/g, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ഀ-ൿ]+/g, " ")
    .trim();
}

export function skeleton(folded: string): string {
  return folded
    .replace(/ksh/g, "ks")
    .replace(/([kgcjtdpbs])h/g, "$1")
    .replace(/zh/g, "l")
    .replace(/ee|ea|ie/g, "i")
    .replace(/oo|ou/g, "u")
    .replace(/aa/g, "a")
    .replace(/w/g, "v")
    .replace(/y/g, "i")
    .replace(/c(?=[ei])/g, "s")
    .replace(/[cq]/g, "k")
    .replace(/(.)\1+/g, "$1");
}

/** Edit distance, giving up once it is certain to exceed `limit`. */
function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row.push(v);
      if (v < low) low = v;
    }
    if (low > limit) return limit + 1;
    prev = row;
  }
  return prev[b.length];
}

function tokenScore(token: string, words: string[], skeletons: string[]): number {
  let best = 0;
  for (const w of words) {
    if (w === token) best = Math.max(best, 100);
    else if (w.startsWith(token)) best = Math.max(best, 85);
    else if (w.includes(token)) best = Math.max(best, 60);
  }
  if (best >= 60) return best;
  const ts = skeleton(token);
  if (ts.length < 3) return best;
  for (const w of skeletons) {
    if (w.startsWith(ts)) best = Math.max(best, 55);
    else if (w.includes(ts)) best = Math.max(best, 45);
    else if (ts.length >= 4) {
      const allow = ts.length >= 8 ? 2 : 1;
      const d = Math.min(distance(ts, w, allow), distance(ts, w.slice(0, ts.length), allow));
      if (d <= allow) best = Math.max(best, 35 - d * 5);
    }
  }
  return best;
}

/** A token matched this well or better counts as a firm match: the word itself, or its spelling skeleton from the start. */
const FIRM = 50;

interface Match {
  score: number;
  /** True when a word matched only loosely: inside another word's skeleton, or by a near miss. */
  weak: boolean;
}

function textScore(query: string, tokens: string[], text: string): Match {
  const folded = fold(text);
  if (!folded) return { score: 0, weak: false };
  const words = folded.split(" ");
  const skeletons = words.map(skeleton);
  let total = 0;
  let weak = false;
  for (const t of tokens) {
    const s = tokenScore(t, words, skeletons);
    if (s === 0) return { score: 0, weak: false };
    if (s < FIRM) weak = true;
    total += s;
  }
  const average = total / tokens.length;
  return { score: folded.startsWith(query) ? average + 10 : average, weak };
}

export interface Ranked {
  entry: SearchEntry;
  score: number;
  weak: boolean;
}

const LIMIT: Record<SearchEntry["kind"], number> = { site: 5, district: 2, deity: 2, festival: 2 };

/** Every entry that matches a query, strongest first. */
export function rankAll(rawQuery: string, entries: SearchEntry[]): Ranked[] {
  const query = fold(rawQuery);
  if (query.length < 2) return [];
  const tokens = query.split(" ");
  const ranked: Ranked[] = [];
  for (const entry of entries) {
    let best: Match = { score: 0, weak: false };
    const consider = (text: string | null | undefined, penalty: number) => {
      if (!text) return;
      const m = textScore(query, tokens, text);
      if (m.score - penalty > best.score) best = { score: m.score - penalty, weak: m.weak };
    };
    consider(entry.en, 0);
    consider(entry.ml, 0);
    for (const extra of entry.also ?? []) consider(extra, 15);
    if (best.score > 0) ranked.push({ entry, ...best });
  }
  ranked.sort((a, b) => b.score - a.score || a.entry.en.localeCompare(b.entry.en));
  return ranked;
}

/**
 * Loose matches are a fallback for misspellings. When anything matches firmly they are
 * noise ("pooram" sitting inside "Thiruvananthapuram"), so they are left out.
 */
export function preferFirm(ranked: Ranked[]): Ranked[] {
  return ranked.some((r) => !r.weak) ? ranked.filter((r) => !r.weak) : ranked;
}

/** All matches for a query, grouped by kind, strongest group first. `limit` caps each group. */
export function groupRanked(ranked: Ranked[], limit?: Record<SearchEntry["kind"], number>): { kind: SearchEntry["kind"]; items: SearchEntry[]; total: number }[] {
  const groups = new Map<SearchEntry["kind"], Ranked[]>();
  for (const r of ranked) {
    const g = groups.get(r.entry.kind) ?? [];
    g.push(r);
    groups.set(r.entry.kind, g);
  }
  return [...groups.entries()]
    .sort((a, b) => b[1][0].score - a[1][0].score)
    .map(([kind, items]) => ({ kind, total: items.length, items: (limit ? items.slice(0, limit[kind]) : items).map((i) => i.entry) }));
}

/** The best suggestions for a query, grouped by kind, strongest group first. */
export function rankEntries(rawQuery: string, entries: SearchEntry[]): { kind: SearchEntry["kind"]; items: SearchEntry[] }[] {
  return groupRanked(preferFirm(rankAll(rawQuery, entries)), LIMIT).map(({ kind, items }) => ({ kind, items }));
}
