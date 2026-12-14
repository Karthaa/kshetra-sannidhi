import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import savedMeta from "@/data/snapshot-meta.json";

/**
 * A saved copy of what the site reads from the database, for running the site while the database
 * is switched off. It is the database's own answers, stored as they came, never made-up data.
 *
 * KS_SNAPSHOT=record  Every read the site makes is stored, one file per distinct request, in
 *                     snapshot/entries/. Run a build and visit every page this way while the
 *                     database is on, then join the files with scripts/snapshot/join.mjs.
 * KS_SNAPSHOT=replay  The site answers its reads from src/data/snapshot.json, bundled with the site
 *                     so that it also runs where there is no file system, and never contacts the
 *                     database. Sending information (the contribute form, the editor's desk) is
 *                     closed, because there is nothing to store it in.
 * Unset               The site reads the database as usual.
 */
export type SnapshotMode = "record" | "replay" | null;

export function snapshotMode(): SnapshotMode {
  const v = process.env.KS_SNAPSHOT;
  return v === "record" || v === "replay" ? v : null;
}

/** True while the site runs from the saved copy: nothing can be sent or signed in to. */
export function isReadOnlyCopy(): boolean {
  return snapshotMode() === "replay";
}

const ENTRY_DIR = path.join(process.cwd(), "snapshot", "entries");

interface Stored {
  key: string;
  status: number;
  headers: Record<string, string>;
  body: string;
}

export interface SnapshotFile {
  meta: { saved_at: string; source: string; entries: number };
  entries: Record<string, Omit<Stored, "key">>;
  /** Whole tables the site's own search runs over when a search was not seen while saving. */
  search: {
    cards: Record<string, unknown>[];
    names: { site_id: string; name: string }[];
    deities: { site_id: string; slug: string }[];
  };
}

/** Headers that carry meaning for the database client: the rest are left out. */
const KEEP_HEADERS = ["content-type", "content-range", "preference-applied"];

function urlOf(input: RequestInfo | URL): URL {
  return new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
}

/** The request as the database sees it, without the host: method, path, query and body. */
export function requestKey(url: URL, method: string, body: string | null): string {
  const rest = url.pathname.replace(/^.*?\/rest\/v1\//, "");
  return `${method.toUpperCase()} ${rest}${url.search} ${body ?? ""}`;
}

function bodyText(init?: RequestInit): string | null {
  const b = init?.body;
  if (b == null) return null;
  if (typeof b === "string") return b;
  throw new Error("The saved copy only understands text request bodies.");
}

function methodOf(input: RequestInfo | URL, init?: RequestInit): string {
  return (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
}

function isReadRequest(url: URL, method: string): boolean {
  if (method === "GET" || method === "HEAD") return true;
  return method === "POST" && /\/rest\/v1\/rpc\/(search_sites|research_coverage)$/.test(url.pathname);
}

/** Wraps the site's fetch so that every successful read is also written to snapshot/entries/. */
export function recordingFetch(inner: typeof fetch): typeof fetch {
  return async (input, init) => {
    const res = await inner(input, init);
    const url = urlOf(input);
    const method = methodOf(input, init);
    if (!url.pathname.includes("/rest/v1/") || !isReadRequest(url, method) || !res.ok) return res;
    const key = requestKey(url, method, bodyText(init));
    const body = method === "HEAD" ? "" : await res.clone().text();
    const headers: Record<string, string> = {};
    for (const h of KEEP_HEADERS) {
      const v = res.headers.get(h);
      if (v) headers[h] = v;
    }
    const stored: Stored = { key, status: res.status, headers, body };
    const name = createHash("sha256").update(key).digest("hex").slice(0, 32);
    fs.mkdirSync(ENTRY_DIR, { recursive: true });
    // Written to a temporary name first, so another build worker never reads half a file.
    const tmp = path.join(ENTRY_DIR, `${name}.${process.pid}.tmp`);
    fs.writeFileSync(tmp, JSON.stringify(stored));
    fs.renameSync(tmp, path.join(ENTRY_DIR, `${name}.json`));
    return res;
  };
}

let loaded: Promise<SnapshotFile> | null = null;

/** Loaded on first use only, so a site reading the database never parses the saved copy. */
function snapshot(): Promise<SnapshotFile> {
  loaded ??= import("@/data/snapshot.json").then((m) => (m.default ?? m) as unknown as SnapshotFile);
  return loaded;
}

function json(status: number, value: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json; charset=utf-8", ...headers } });
}

/** A fetch that answers from snapshot/data.json and never goes to the network. */
export function replayFetch(): typeof fetch {
  return async (input, init) => {
    const url = urlOf(input);
    const method = methodOf(input, init);
    if (!isReadRequest(url, method)) {
      return json(503, { message: "This copy of the site is read-only: nothing can be sent or changed." });
    }
    const body = bodyText(init);
    const saved = await snapshot();
    const hit = saved.entries[requestKey(url, method, body)];
    if (hit) return new Response(method === "HEAD" ? null : hit.body, { status: hit.status, headers: hit.headers });
    if (url.pathname.endsWith("/rpc/search_sites") && body) return json(200, searchLocally(saved, JSON.parse(body) as SearchArgs));
    // An address for a record that does not exist: the database would have found nothing.
    if (method === "GET" && /(^|&)slug=eq\./.test(url.search.slice(1))) return json(200, []);
    console.error(`Not in the saved copy: ${requestKey(url, method, body)}`);
    return json(503, { message: "This page needs information that is not in the saved copy of the site." });
  };
}

interface SearchArgs {
  q: string | null;
  p_district: string | null;
  p_type: string | null;
  p_deity: string | null;
  p_limit: number | null;
  p_offset: number | null;
}

/** The trigrams PostgreSQL's pg_trgm makes from a text: each word padded with two spaces before and one after. */
function trigrams(text: string): Set<string> {
  const out = new Set<string>();
  for (const word of text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean)) {
    const chars = [" ", " ", ...word, " "];
    for (let i = 0; i + 2 < chars.length; i++) out.add(chars.slice(i, i + 3).join(""));
  }
  return out;
}

/**
 * Close to pg_trgm's word_similarity: how much of the search text appears in the best-matching run
 * of words in the name. Used only to rank and to let a slightly misspelt name still match.
 */
function wordSimilarity(needle: string, name: string): number {
  const want = trigrams(needle);
  if (!want.size) return 0;
  const words = name.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  let best = 0;
  for (let i = 0; i < words.length; i++) {
    for (let j = i; j < words.length; j++) {
      const have = trigrams(words.slice(i, j + 1).join(" "));
      let common = 0;
      for (const t of want) if (have.has(t)) common++;
      const extra = [...have].filter((t) => !want.has(t)).length;
      best = Math.max(best, common / (want.size + extra));
    }
  }
  return best;
}

/** The database's search_sites, run over the saved tables, for searches not seen while saving. */
function searchLocally(saved: SnapshotFile, args: SearchArgs): Record<string, unknown>[] {
  const { cards, names, deities } = saved.search;
  const needle = (args.q ?? "").trim().toLowerCase() || null;
  const namesBySite = new Map<string, string[]>();
  for (const n of names) namesBySite.set(n.site_id, [...(namesBySite.get(n.site_id) ?? []), n.name.toLowerCase()]);
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const ml = (v: unknown) => (v && typeof v === "object" ? str((v as Record<string, unknown>).ml) : "");
  const scored: { card: Record<string, unknown>; score: number | null }[] = [];
  for (const card of cards) {
    const id = str(card.id);
    if (args.p_district && card.district_slug !== args.p_district) continue;
    if (args.p_type && card.site_type !== args.p_type) continue;
    if (args.p_deity && !deities.some((d) => d.site_id === id && d.slug === args.p_deity)) continue;
    const own = namesBySite.get(id) ?? [];
    const score = needle ? Math.max(0, ...own.map((n) => wordSimilarity(needle, n))) : null;
    if (needle) {
      const found =
        own.some((n) => n.includes(needle)) ||
        (score ?? 0) >= 0.5 ||
        str(card.locality).toLowerCase().includes(needle) ||
        ml(card.locality_local).includes(needle) ||
        str(card.district_name_en).toLowerCase().includes(needle) ||
        ml(card.district_name_local).includes(needle) ||
        `${str(card.deity_name_en)} ${str(card.deity_local_name)}`.toLowerCase().includes(needle) ||
        ml(card.deity_name_local).includes(needle);
      if (!found) continue;
    }
    scored.push({ card, score });
  }
  scored.sort((a, b) =>
    (b.score ?? -1) - (a.score ?? -1) ||
    Number(a.card.district_sort ?? 0) - Number(b.card.district_sort ?? 0) ||
    str(a.card.name_en).localeCompare(str(b.card.name_en), "en"),
  );
  const limit = Math.min(Math.max(args.p_limit ?? 24, 1), 200);
  const offset = Math.max(args.p_offset ?? 0, 0);
  return scored.slice(offset, offset + limit).map((s) => s.card);
}

/** When the saved copy was taken, while the site runs from it; otherwise null. */
export function savedCopyDate(): string | null {
  return isReadOnlyCopy() ? savedMeta.saved_at : null;
}
