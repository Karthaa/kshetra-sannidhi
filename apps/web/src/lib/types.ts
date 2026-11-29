export type LocalText = Record<string, string | undefined>;

export type RecordStatus = "candidate" | "in_research" | "source_supported" | "human_reviewed" | "published" | "archived";
export type ClaimStatus =
  | "verified" | "multi_source" | "single_source" | "traditional_account"
  | "community_contributed" | "unverified" | "disputed" | "outdated" | "rejected";
export type SiteType = "temple" | "kavu" | "shrine" | "cave_temple" | "temple_complex" | "family_temple" | "other";
export type ClaimType =
  | "location" | "deity" | "history" | "founding" | "legend" | "architecture" | "inscription" | "festival"
  | "ritual" | "offering" | "tradition" | "administration" | "heritage_status" | "visitor_info" | "other";
export type Reliability = "high" | "medium" | "low" | "unassessed";
export type UsePolicy = "cite_and_summarise" | "lead_only" | "open_licence_attribution" | "public_domain" | "restricted_check_first";
export type LocationAccuracy = "exact_structure" | "premises" | "locality" | "approximate" | "unknown";

export interface SiteCard {
  id: string;
  slug: string;
  site_type: SiteType;
  status: RecordStatus;
  origin: string;
  locality: string | null;
  locality_local: LocalText;
  known_gaps: string[];
  created_at: string;
  updated_at: string;
  district_slug: string;
  district_name_en: string;
  district_name_local: LocalText;
  district_sort: number;
  name_en: string | null;
  name_ml: string | null;
  managing_org_slug: string | null;
  managing_org_name_en: string | null;
  managing_org_name_local: LocalText | null;
  deity_slug: string | null;
  deity_name_en: string | null;
  deity_name_local: LocalText | null;
  deity_local_name: string | null;
  lat: number | null;
  lng: number | null;
  location_accuracy: LocationAccuracy | null;
  image_url: string | null;
  image_author: string | null;
  image_licence: string | null;
  image_licence_url: string | null;
  image_source_page_url: string | null;
  summary_en: string | null;
  summary_ml: string | null;
  claim_count: number;
  source_count: number;
}

export interface SourceRow {
  id: string;
  code: string;
  title: string;
  publisher: string | null;
  url: string | null;
  bibliographic_reference: string | null;
  language_codes: string[];
  category: string;
  reliability: Reliability;
  reliability_reason: string | null;
  use_policy: UsePolicy;
  usage_restrictions: string | null;
  coverage: string | null;
  accessed_on: string | null;
  lists_temples: boolean;
  temple_list_note: string | null;
}

export interface EvidenceRow {
  id: string;
  locator: string | null;
  summary: string;
  supports: boolean;
  quote: string | null;
  quote_language: string | null;
  sources: Pick<SourceRow, "id" | "code" | "title" | "publisher" | "url" | "reliability" | "category"> | null;
}

export interface ClaimRow {
  id: string;
  claim_type: ClaimType;
  statement: string;
  language_code: string;
  status: ClaimStatus;
  conflict_note: string | null;
  origin: string;
  sort_order: number;
  review: "unreviewed" | "human_reviewed";
  claim_evidence: EvidenceRow[];
  claim_translations: { language_code: string; statement: string; origin: string; review: string }[];
}

export interface SiteDetail {
  card: SiteCard;
  names: { language_code: string; script: string; name: string; kind: string; as_found_in_source: boolean }[];
  deities: {
    role: "presiding" | "subsidiary";
    local_name: string | null;
    local_name_local: LocalText;
    note: string | null;
    deities: { slug: string; name_en: string; name_local: LocalText } | null;
  }[];
  festivals: { id: string; name_en: string; name_local: LocalText; timing_text: string | null }[];
  /** The main photograph's description (English) and whether an editor has approved the photograph. */
  photo: { alt_text: string | null; moderation: "pending" | "approved" | "rejected" } | null;
  claims: ClaimRow[];
  /** Outside material an editor approved for this record. Never evidence for its statements. */
  resources: PublicResource[];
}

/** An outside resource as readers see it: only after an editor approved it, and only beside a record readers can see. */
export interface PublicResource {
  id: string;
  kind: "video" | "article" | "photograph" | "archive" | "official" | "other";
  url: string;
  provider: "youtube" | "vimeo" | "internet_archive" | "wikimedia_commons" | "web";
  provider_ref: string | null;
  title: string;
  title_language: string | null;
  creator_name: string | null;
  creator_url: string | null;
  publisher_name: string | null;
  publisher_type: string;
  published_on: string | null;
  published_precision: "day" | "month" | "year" | null;
  language_codes: string[];
  duration_seconds: number | null;
  nature: string;
  embed_allowed: boolean | null;
  licence: string | null;
  relevance: "main_subject" | "covers_in_part";
}

export interface DistrictCoverage {
  district_slug: string;
  district_name_en: string;
  district_name_local: LocalText;
  sort_order: number;
  candidates: number;
  in_research: number;
  source_supported: number;
  human_reviewed: number;
  published: number;
  total: number;
}

export interface DeityFacet {
  slug: string;
  name_en: string;
  name_local: LocalText;
  site_count: number;
}

export interface FestivalListing {
  id: string;
  /** The address of this festival's page: its English name, then the slug of the place. */
  slug: string;
  name_en: string;
  name_local: LocalText;
  /** Timing in the source's own words. Never a date for a particular year. */
  timing_text: string | null;
  /** Malayalam month, held only when the source's wording names one. */
  month: string | null;
  source_id: string | null;
  created_at: string;
  site: Pick<
    SiteCard,
    "slug" | "name_en" | "name_ml" | "locality" | "district_slug" | "district_name_en" | "district_name_local" | "district_sort" | "deity_slug" | "deity_name_en" | "deity_name_local"
  >;
}

export interface ClaimListing {
  id: string;
  claim_type: ClaimType;
  statement: string;
  status: ClaimStatus;
  statement_ml: string | null;
  site: Pick<SiteCard, "slug" | "name_en" | "name_ml" | "district_name_en" | "district_name_local">;
}

export interface SiteConfig {
  environment: string;
  previewMode: boolean;
  /** Records whose photograph may open the home page, in order of preference. */
  heroSites: string[];
}
