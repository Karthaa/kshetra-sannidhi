import { cacheLife, cacheTag } from "next/cache";
import { malayalamMonthKey, slugify } from "./format";
import { isReadOnlyCopy } from "./snapshot";
import { publicClient } from "./supabase";
import type { SearchEntry } from "./search";
import type {
  ClaimListing, ClaimRow, ClaimType, DeityFacet, DistrictCoverage, FestivalListing,
  PublicResource, SiteCard, SiteConfig, SiteDetail, SourceRow,
} from "./types";

// All reads go through the public role. Row level security in the database is
// the access boundary; nothing here filters for safety.

/** From the saved copy nothing changes, so nothing is ever looked up again. */
// The second is Next.js's "minutes" profile, written out so that the two can be chosen between.
const LIFE = isReadOnlyCopy() ? { stale: 300, revalidate: 31_536_000, expire: 31_536_000 } : { stale: 300, revalidate: 60, expire: 3600 };

function fail(what: string, message: string): never {
  throw new Error(`Could not load ${what}: ${message}`);
}

export async function getSiteConfig(): Promise<SiteConfig> {
  "use cache";
  cacheLife(LIFE);
  cacheTag("config");
  const { data, error } = await publicClient().from("app_settings").select("key,value");
  if (error) fail("site settings", error.message);
  const map = new Map((data ?? []).map((r) => [r.key as string, r.value as unknown]));
  return {
    environment: String(map.get("environment") ?? "production"),
    previewMode: map.get("public_min_record_status") === "source_supported",
    heroSites: Array.isArray(map.get("home_hero_sites")) ? (map.get("home_hero_sites") as unknown[]).filter((v): v is string => typeof v === "string") : [],
  };
}

export async function getSiteCards(): Promise<SiteCard[]> {
  "use cache";
  cacheLife(LIFE);
  cacheTag("sites");
  const { data, error } = await publicClient()
    .from("site_cards")
    .select("*")
    .order("district_sort")
    .order("name_en")
    .limit(1000);
  if (error) fail("records", error.message);
  return (data ?? []) as SiteCard[];
}

export interface SearchParams {
  q?: string;
  district?: string;
  type?: string;
  deity?: string;
}

export async function searchSites(params: SearchParams): Promise<SiteCard[]> {
  "use cache";
  cacheLife(LIFE);
  cacheTag("sites");
  const { data, error } = await publicClient().rpc("search_sites", {
    q: params.q?.trim() || null,
    p_district: params.district || null,
    p_type: params.type || null,
    p_deity: params.deity || null,
    p_limit: 200,
    p_offset: 0,
  });
  if (error) fail("search results", error.message);
  return (data ?? []) as SiteCard[];
}

export async function getSiteDetail(slug: string): Promise<SiteDetail | null> {
  "use cache";
  cacheLife(LIFE);
  cacheTag("sites", `site:${slug}`);
  const db = publicClient();
  const { data: card, error } = await db.from("site_cards").select("*").eq("slug", slug).maybeSingle();
  if (error) fail("the record", error.message);
  if (!card) return null;
  const id = (card as SiteCard).id;

  const [names, deities, festivals, photo, claims, resources] = await Promise.all([
    db.from("site_names").select("language_code,script,name,kind,as_found_in_source").eq("site_id", id).order("kind"),
    db.from("site_deities").select("role,local_name,local_name_local,note,deities(slug,name_en,name_local)").eq("site_id", id).order("role"),
    db.from("site_festivals").select("id,name_en,name_local,timing_text").eq("site_id", id).order("created_at"),
    // The description of the main photograph. The card view carries the credit but not this text.
    db.from("media_assets").select("alt_text,moderation").eq("site_id", id).eq("is_primary", true).maybeSingle(),
    db.from("claims")
      .select("id,claim_type,statement,language_code,status,conflict_note,origin,sort_order,review,claim_evidence(id,locator,summary,supports,quote,quote_language,sources(id,code,title,publisher,url,reliability,category)),claim_translations(language_code,statement,origin,review)")
      .eq("site_id", id)
      .order("sort_order"),
    // Readers are given only links to approved, unrestricted resources; the database decides that.
    db.from("site_resources")
      .select("relevance,sort_order,external_resources(id,kind,url,provider,provider_ref,title,title_language,creator_name,creator_url,publisher_name,publisher_type,published_on,published_precision,language_codes,duration_seconds,nature,embed_allowed,licence)")
      .eq("site_id", id)
      .order("sort_order"),
  ]);
  for (const r of [names, deities, festivals, photo, claims, resources]) {
    if (r.error) fail("the record", r.error.message);
  }
  return {
    card: card as SiteCard,
    names: (names.data ?? []) as SiteDetail["names"],
    deities: (deities.data ?? []) as unknown as SiteDetail["deities"],
    festivals: (festivals.data ?? []) as SiteDetail["festivals"],
    photo: (photo.data ?? null) as SiteDetail["photo"],
    claims: (claims.data ?? []) as unknown as ClaimRow[],
    resources: ((resources.data ?? []) as unknown as { relevance: PublicResource["relevance"]; external_resources: Omit<PublicResource, "relevance"> | null }[])
      .filter((l) => l.external_resources)
      .map((l) => ({ ...l.external_resources!, language_codes: l.external_resources!.language_codes ?? [], relevance: l.relevance })),
  };
}

export async function getCoverage(): Promise<DistrictCoverage[]> {
  "use cache";
  cacheLife(LIFE);
  cacheTag("sites");
  const { data, error } = await publicClient().rpc("research_coverage");
  if (error) fail("coverage", error.message);
  return (data ?? []) as DistrictCoverage[];
}

export async function getDeityFacets(): Promise<DeityFacet[]> {
  "use cache";
  cacheLife(LIFE);
  cacheTag("sites");
  const { data, error } = await publicClient()
    .from("deity_facets")
    .select("slug,name_en,name_local,site_count")
    .order("site_count", { ascending: false })
    .order("name_en");
  if (error) fail("deities", error.message);
  return (data ?? []) as DeityFacet[];
}

export async function getFestivals(): Promise<FestivalListing[]> {
  "use cache";
  cacheLife(LIFE);
  cacheTag("sites");
  const [fest, cards] = await Promise.all([
    publicClient().from("site_festivals").select("id,site_id,name_en,name_local,timing_text,ml_month,source_id,created_at").order("id").limit(2000),
    getSiteCards(),
  ]);
  if (fest.error) fail("festivals", fest.error.message);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const out: FestivalListing[] = [];
  const taken = new Set<string>();
  // Rows arrive in id order, so a repeated name at one place always gets the same address.
  for (const f of fest.data ?? []) {
    const c = byId.get(f.site_id as string);
    if (!c) continue;
    const base = `${slugify(f.name_en as string) || "festival"}-${c.slug}`;
    let slug = base;
    for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`;
    taken.add(slug);
    out.push({
      id: f.id as string,
      slug,
      name_en: f.name_en as string,
      name_local: (f.name_local ?? {}) as FestivalListing["name_local"],
      timing_text: f.timing_text as string | null,
      month: malayalamMonthKey(f.ml_month as number | null),
      source_id: f.source_id as string | null,
      created_at: f.created_at as string,
      site: {
        slug: c.slug, name_en: c.name_en, name_ml: c.name_ml, locality: c.locality,
        district_slug: c.district_slug, district_name_en: c.district_name_en, district_name_local: c.district_name_local, district_sort: c.district_sort,
        deity_slug: c.deity_slug, deity_name_en: c.deity_name_en, deity_name_local: c.deity_name_local,
      },
    });
  }
  const placeName = (f: FestivalListing) => f.site.name_en ?? f.site.slug;
  return out.sort((a, b) => a.site.district_sort - b.site.district_sort || placeName(a).localeCompare(placeName(b), "en") || a.name_en.localeCompare(b.name_en, "en"));
}

export async function getClaimsByType(types: ClaimType[]): Promise<ClaimListing[]> {
  "use cache";
  cacheLife(LIFE);
  cacheTag("sites");
  const [claims, cards] = await Promise.all([
    publicClient()
      .from("claims")
      .select("id,site_id,claim_type,statement,status,sort_order,claim_translations(language_code,statement)")
      .in("claim_type", types)
      .order("sort_order")
      .limit(2000),
    getSiteCards(),
  ]);
  if (claims.error) fail("statements", claims.error.message);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const out: ClaimListing[] = [];
  for (const row of claims.data ?? []) {
    const c = byId.get(row.site_id as string);
    if (!c) continue;
    const tr = (row.claim_translations as { language_code: string; statement: string }[] | null) ?? [];
    out.push({
      id: row.id as string,
      claim_type: row.claim_type as ClaimType,
      statement: row.statement as string,
      status: row.status as ClaimListing["status"],
      statement_ml: tr.find((t) => t.language_code === "ml")?.statement ?? null,
      site: {
        slug: c.slug, name_en: c.name_en, name_ml: c.name_ml,
        district_name_en: c.district_name_en, district_name_local: c.district_name_local,
      },
    });
  }
  return out;
}

export async function getSources(): Promise<SourceRow[]> {
  "use cache";
  cacheLife(LIFE);
  cacheTag("sources");
  const { data, error } = await publicClient()
    .from("sources")
    .select("id,code,title,publisher,url,bibliographic_reference,language_codes,category,reliability,reliability_reason,use_policy,usage_restrictions,coverage,accessed_on,lists_temples,temple_list_note")
    .order("code")
    .limit(2000);
  if (error) fail("sources", error.message);
  return (data ?? []) as SourceRow[];
}

export interface Stats {
  sites: number;
  claims: number;
  sources: number;
  districtsStarted: number;
}

export async function getStats(): Promise<Stats> {
  "use cache";
  cacheLife(LIFE);
  cacheTag("sites");
  const db = publicClient();
  const [cards, claims, sources] = await Promise.all([
    getSiteCards(),
    db.from("claims").select("id", { count: "exact", head: true }),
    db.from("sources").select("id", { count: "exact", head: true }),
  ]);
  if (claims.error) fail("statistics", claims.error.message);
  if (sources.error) fail("statistics", sources.error.message);
  return {
    sites: cards.length,
    claims: claims.count ?? 0,
    sources: sources.count ?? 0,
    districtsStarted: new Set(cards.map((c) => c.district_slug)).size,
  };
}

/** Names for search: every visible place, each district, each presiding deity and each recorded festival. */
export async function getSearchIndex(): Promise<SearchEntry[]> {
  "use cache";
  cacheLife(LIFE);
  cacheTag("sites");
  const [cards, coverage, deities, festivals, names] = await Promise.all([
    getSiteCards(),
    getCoverage(),
    getDeityFacets(),
    getFestivals(),
    publicClient().from("site_names").select("site_id,name").limit(5000),
  ]);
  if (names.error) fail("names", names.error.message);
  const alsoBySite = new Map<string, string[]>();
  for (const n of names.data ?? []) {
    const list = alsoBySite.get(n.site_id as string) ?? [];
    list.push(n.name as string);
    alsoBySite.set(n.site_id as string, list);
  }
  const perDistrict = new Map<string, number>();
  for (const c of cards) perDistrict.set(c.district_slug, (perDistrict.get(c.district_slug) ?? 0) + 1);

  const out: SearchEntry[] = [];
  for (const c of cards) {
    const shown = new Set([c.name_en, c.name_ml]);
    out.push({
      kind: "site",
      slug: c.slug,
      en: c.name_en ?? c.name_ml ?? c.slug,
      ml: c.name_ml,
      whereEn: [c.locality, c.district_name_en].filter(Boolean).join(", "),
      whereMl: [c.locality_local?.ml, c.district_name_local?.ml ?? c.district_name_en].filter(Boolean).join(", "),
      type: c.site_type,
      also: [...(alsoBySite.get(c.id) ?? []).filter((n) => !shown.has(n)), ...(c.locality ? [c.locality] : [])],
    });
  }
  for (const d of coverage) {
    out.push({ kind: "district", slug: d.district_slug, en: d.district_name_en, ml: d.district_name_local?.ml ?? null, count: perDistrict.get(d.district_slug) ?? 0 });
  }
  for (const g of deities) {
    out.push({ kind: "deity", slug: g.slug, en: g.name_en, ml: g.name_local?.ml ?? null, count: g.site_count });
  }
  // A festival is recorded at one place. The same name at two places is two entries, each with its own page.
  const seen = new Set<string>();
  for (const f of festivals) {
    const key = `${f.site.slug}|${f.name_en.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      kind: "festival",
      slug: f.slug,
      en: f.name_en,
      ml: f.name_local?.ml ?? null,
      whereEn: [f.site.name_en ?? f.site.name_ml, f.site.district_name_en].filter(Boolean).join(", "),
      whereMl: [f.site.name_ml ?? f.site.name_en, f.site.district_name_local?.ml ?? f.site.district_name_en].filter(Boolean).join(", "),
    });
  }
  return out;
}

export interface DeityLink {
  site_id: string;
  role: "presiding" | "subsidiary";
  local_name: string | null;
  deity_slug: string;
}

/** Which deity is recorded at which place, in either role. */
export async function getDeityLinks(): Promise<DeityLink[]> {
  "use cache";
  cacheLife(LIFE);
  cacheTag("sites");
  const { data, error } = await publicClient().from("site_deities").select("site_id,role,local_name,deities(slug)").limit(5000);
  if (error) fail("deities", error.message);
  const out: DeityLink[] = [];
  for (const row of data ?? []) {
    const slug = (row.deities as unknown as { slug: string } | null)?.slug;
    if (!slug) continue;
    out.push({ site_id: row.site_id as string, role: row.role as DeityLink["role"], local_name: row.local_name as string | null, deity_slug: slug });
  }
  return out;
}

const MONTH_STARTS: [number, number, string][] = [
  [1, 15, "makaram"], [2, 13, "kumbham"], [3, 15, "meenam"], [4, 14, "medam"], [5, 15, "edavam"], [6, 15, "mithunam"],
  [7, 17, "karkidakam"], [8, 17, "chingam"], [9, 17, "kanni"], [10, 18, "thulam"], [11, 17, "vrischikam"], [12, 16, "dhanu"],
];

/**
 * The Malayalam month for today, to the nearest day or two. Malayalam months
 * follow the sun and begin on nearly the same civil date every year; the exact
 * day shifts by one, so this is shown as approximate and never used as a date.
 */
export async function approximateMalayalamMonth(): Promise<string> {
  "use cache";
  cacheLife("hours");
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", month: "numeric", day: "numeric" }).formatToParts(new Date());
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  let key = "dhanu";
  for (const [m, d, name] of MONTH_STARTS) {
    if (month > m || (month === m && day >= d)) key = name;
  }
  return key;
}
