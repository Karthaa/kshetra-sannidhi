import { cacheLife, cacheTag } from "next/cache";
import { publicClient } from "./supabase";
import type {
  ClaimListing, ClaimRow, ClaimType, DeityFacet, DistrictCoverage, FestivalListing,
  SiteCard, SiteConfig, SiteDetail, SourceRow,
} from "./types";

// All reads go through the public role. Row level security in the database is
// the access boundary; nothing here filters for safety.

function fail(what: string, message: string): never {
  throw new Error(`Could not load ${what}: ${message}`);
}

export async function getSiteConfig(): Promise<SiteConfig> {
  "use cache";
  cacheLife("minutes");
  cacheTag("config");
  const { data, error } = await publicClient().from("app_settings").select("key,value");
  if (error) fail("site settings", error.message);
  const map = new Map((data ?? []).map((r) => [r.key as string, r.value as unknown]));
  return {
    environment: String(map.get("environment") ?? "production"),
    previewMode: map.get("public_min_record_status") === "source_supported",
  };
}

export async function getSiteCards(): Promise<SiteCard[]> {
  "use cache";
  cacheLife("minutes");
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
  cacheLife("minutes");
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
  cacheLife("minutes");
  cacheTag("sites", `site:${slug}`);
  const db = publicClient();
  const { data: card, error } = await db.from("site_cards").select("*").eq("slug", slug).maybeSingle();
  if (error) fail("the record", error.message);
  if (!card) return null;
  const id = (card as SiteCard).id;

  const [names, deities, festivals, claims] = await Promise.all([
    db.from("site_names").select("language_code,script,name,kind,as_found_in_source").eq("site_id", id).order("kind"),
    db.from("site_deities").select("role,local_name,local_name_local,note,deities(slug,name_en,name_local)").eq("site_id", id).order("role"),
    db.from("site_festivals").select("id,name_en,name_local,timing_text").eq("site_id", id).order("created_at"),
    db.from("claims")
      .select("id,claim_type,statement,language_code,status,conflict_note,origin,sort_order,review,claim_evidence(id,locator,summary,supports,quote,quote_language,sources(id,code,title,publisher,url,reliability,category)),claim_translations(language_code,statement,origin,review)")
      .eq("site_id", id)
      .order("sort_order"),
  ]);
  for (const r of [names, deities, festivals, claims]) {
    if (r.error) fail("the record", r.error.message);
  }
  return {
    card: card as SiteCard,
    names: (names.data ?? []) as SiteDetail["names"],
    deities: (deities.data ?? []) as unknown as SiteDetail["deities"],
    festivals: (festivals.data ?? []) as SiteDetail["festivals"],
    claims: (claims.data ?? []) as unknown as ClaimRow[],
  };
}

export async function getCoverage(): Promise<DistrictCoverage[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("sites");
  const { data, error } = await publicClient().rpc("research_coverage");
  if (error) fail("coverage", error.message);
  return (data ?? []) as DistrictCoverage[];
}

export async function getDeityFacets(): Promise<DeityFacet[]> {
  "use cache";
  cacheLife("minutes");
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
  cacheLife("minutes");
  cacheTag("sites");
  const [fest, cards] = await Promise.all([
    publicClient().from("site_festivals").select("id,site_id,name_en,name_local,timing_text").limit(2000),
    getSiteCards(),
  ]);
  if (fest.error) fail("festivals", fest.error.message);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const out: FestivalListing[] = [];
  for (const f of fest.data ?? []) {
    const c = byId.get(f.site_id as string);
    if (!c) continue;
    out.push({
      id: f.id as string,
      name_en: f.name_en as string,
      name_local: (f.name_local ?? {}) as FestivalListing["name_local"],
      timing_text: f.timing_text as string | null,
      site: {
        slug: c.slug, name_en: c.name_en, name_ml: c.name_ml, locality: c.locality,
        district_name_en: c.district_name_en, district_name_local: c.district_name_local,
      },
    });
  }
  return out;
}

export async function getClaimsByType(types: ClaimType[]): Promise<ClaimListing[]> {
  "use cache";
  cacheLife("minutes");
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
  cacheLife("minutes");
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
  cacheLife("minutes");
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
