import type { SiteType } from "./types";

// Suggestion matching, shared by the server (to build the index) and the
// browser (to rank it). Spelling of Malayalam names in Latin letters varies
// a great deal (Guruvayur, Guruvayoor; Sree, Sri, Shri), so matching works on
// a "skeleton" that folds those variants together and then allows a small typo.

export interface SearchEntry {
  kind: "site" | "district" | "deity";
  slug: string;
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

function textScore(query: string, tokens: string[], text: string): number {
  const folded = fold(text);
  if (!folded) return 0;
  const words = folded.split(" ");
  const skeletons = words.map(skeleton);
  let total = 0;
  for (const t of tokens) {
    const s = tokenScore(t, words, skeletons);
    if (s === 0) return 0;
    total += s;
  }
  const average = total / tokens.length;
  return folded.startsWith(query) ? average + 10 : average;
}

export interface Ranked {
  entry: SearchEntry;
  score: number;
}

const LIMIT: Record<SearchEntry["kind"], number> = { site: 5, district: 2, deity: 2 };

/** The best suggestions for a query, grouped by kind, strongest group first. */
export function rankEntries(rawQuery: string, entries: SearchEntry[]): { kind: SearchEntry["kind"]; items: SearchEntry[] }[] {
  const query = fold(rawQuery);
  if (query.length < 2) return [];
  const tokens = query.split(" ");
  const ranked: Ranked[] = [];
  for (const entry of entries) {
    let score = Math.max(textScore(query, tokens, entry.en), entry.ml ? textScore(query, tokens, entry.ml) : 0);
    for (const extra of entry.also ?? []) score = Math.max(score, textScore(query, tokens, extra) - 15);
    if (score > 0) ranked.push({ entry, score });
  }
  ranked.sort((a, b) => b.score - a.score || a.entry.en.localeCompare(b.entry.en));
  const groups = new Map<SearchEntry["kind"], Ranked[]>();
  for (const r of ranked) {
    const g = groups.get(r.entry.kind) ?? [];
    if (g.length < LIMIT[r.entry.kind]) g.push(r);
    groups.set(r.entry.kind, g);
  }
  return [...groups.entries()]
    .sort((a, b) => b[1][0].score - a[1][0].score)
    .map(([kind, items]) => ({ kind, items: items.map((i) => i.entry) }));
}
