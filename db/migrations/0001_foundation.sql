-- Kshetra Sannidhi: foundation schema
-- Core idea: a sacred site is an identity record. Facts about it are claims.
-- Every claim carries a status and links to sources through evidence rows.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists postgis with schema extensions;

-- ---------------------------------------------------------------------------
-- Enumerations (workflow vocabularies that application code depends on)
-- ---------------------------------------------------------------------------
create type public.record_status as enum
  ('candidate', 'in_research', 'source_supported', 'human_reviewed', 'published', 'archived');

create type public.claim_status as enum
  ('verified', 'multi_source', 'single_source', 'traditional_account',
   'community_contributed', 'unverified', 'disputed', 'outdated', 'rejected');

create type public.sensitivity_level as enum ('public', 'restricted');
create type public.content_origin as enum ('human_research', 'ai_assisted', 'community', 'import');
create type public.translation_origin as enum
  ('original', 'human_translation', 'machine_translation', 'transliteration');
create type public.review_state as enum ('unreviewed', 'human_reviewed');
create type public.name_kind as enum ('primary', 'alternate', 'historical', 'colloquial', 'transliteration');
create type public.location_accuracy as enum
  ('exact_structure', 'premises', 'locality', 'approximate', 'unknown');
create type public.staff_role as enum ('contributor', 'researcher', 'reviewer', 'editor', 'admin');
create type public.source_reliability as enum ('high', 'medium', 'low', 'unassessed');
create type public.source_use_policy as enum
  ('cite_and_summarise', 'lead_only', 'open_licence_attribution', 'public_domain', 'restricted_check_first');
create type public.submission_status as enum ('new', 'triaged', 'accepted', 'rejected', 'spam');
create type public.review_decision as enum ('approved', 'changes_requested', 'rejected');
create type public.moderation_state as enum ('pending', 'approved', 'rejected');

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
create table public.languages (
  code           text primary key check (code ~ '^[a-z]{2,3}$'),
  name_en        text not null,
  name_native    text not null,
  default_script text not null check (default_script ~ '^[A-Z][a-z]{3}$'),
  is_active      boolean not null default false,
  sort_order     smallint not null default 100
);
comment on table public.languages is 'Languages the platform stores. is_active marks languages shown in the interface.';

create table public.states (
  id         smallint generated always as identity primary key,
  code       text not null unique check (code ~ '^[A-Z]{2}$'),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en    text not null,
  name_local jsonb not null default '{}'::jsonb
);

create table public.districts (
  id         smallint generated always as identity primary key,
  state_id   smallint not null references public.states(id),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en    text not null,
  name_local jsonb not null default '{}'::jsonb,
  sort_order smallint not null default 100,
  unique (state_id, name_en)
);
create index districts_state_idx on public.districts (state_id);

create table public.site_types (
  code        text primary key check (code ~ '^[a-z_]+$'),
  name_en     text not null,
  name_local  jsonb not null default '{}'::jsonb,
  description text,
  sort_order  smallint not null default 100
);

create table public.claim_types (
  code        text primary key check (code ~ '^[a-z_]+$'),
  name_en     text not null,
  name_local  jsonb not null default '{}'::jsonb,
  sort_order  smallint not null default 100
);

create table public.source_categories (
  code        text primary key check (code ~ '^[a-z_]+$'),
  name_en     text not null,
  name_local  jsonb not null default '{}'::jsonb,
  sort_order  smallint not null default 100
);

create table public.organizations (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en    text not null,
  name_local jsonb not null default '{}'::jsonb,
  kind       text not null default 'other'
             check (kind in ('devaswom_board', 'temple_trust', 'government', 'private_trust', 'community', 'other')),
  website    text check (website is null or website ~* '^https?://'),
  created_at timestamptz not null default now()
);
comment on table public.organizations is 'Bodies that manage sites, such as Devaswom boards and temple trusts.';

create table public.historical_periods (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en    text not null,
  name_local jsonb not null default '{}'::jsonb,
  start_year integer,
  end_year   integer,
  note       text,
  check (start_year is null or end_year is null or start_year <= end_year)
);

-- ---------------------------------------------------------------------------
-- Staff and contributors
-- ---------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or length(display_name) <= 120),
  role         public.staff_role not null default 'contributor',
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.profiles is 'One row per signed-in user. role decides what they may edit, review and publish.';

-- ---------------------------------------------------------------------------
-- Source registry
-- ---------------------------------------------------------------------------
create table public.sources (
  id                      uuid primary key default gen_random_uuid(),
  code                    text not null unique check (code ~ '^KS-SRC-[0-9]{4,}$'),
  title                   text not null check (length(btrim(title)) > 0),
  publisher               text,
  url                     text check (url is null or url ~* '^https?://'),
  bibliographic_reference text,
  language_codes          text[] not null default '{en}',
  category                text not null references public.source_categories(code),
  reliability             public.source_reliability not null default 'unassessed',
  reliability_reason      text,
  use_policy              public.source_use_policy not null default 'cite_and_summarise',
  usage_restrictions      text,
  coverage                text,
  accessed_on             date,
  was_fetched             boolean not null default false,
  lists_temples           boolean not null default false,
  temple_list_note        text,
  research_notes          text,
  origin                  public.content_origin not null default 'human_research',
  is_public               boolean not null default true,
  created_by              uuid references auth.users(id),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  check (url is not null or bibliographic_reference is not null)
);
create unique index sources_url_unique on public.sources (lower(url)) where url is not null;
create index sources_category_idx on public.sources (category);
comment on column public.sources.was_fetched is 'True when a researcher actually opened the source, not just saw it listed.';
comment on column public.sources.use_policy is 'How content from this source may be used. lead_only sources never support a public claim on their own.';

-- ---------------------------------------------------------------------------
-- Sacred sites (temples, kavus, shrines ...)
-- ---------------------------------------------------------------------------
create table public.sacred_sites (
  id                        uuid primary key default gen_random_uuid(),
  slug                      text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  site_type                 text not null references public.site_types(code),
  district_id               smallint not null references public.districts(id),
  locality                  text,
  locality_local            jsonb not null default '{}'::jsonb,
  managing_org_id           uuid references public.organizations(id),
  managing_org_source_id    uuid references public.sources(id),
  status                    public.record_status not null default 'candidate',
  sensitivity               public.sensitivity_level not null default 'public',
  publication_authorization text,
  origin                    public.content_origin not null default 'human_research',
  origin_detail             text,
  duplicate_of              uuid references public.sacred_sites(id),
  discovered_in_source_id   uuid references public.sources(id),
  discovery_note            text,
  known_gaps                text[] not null default '{}',
  reviewed_by               uuid references auth.users(id),
  reviewed_at               timestamptz,
  published_by              uuid references auth.users(id),
  published_at              timestamptz,
  created_by                uuid references auth.users(id),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  constraint site_not_own_duplicate check (duplicate_of is null or duplicate_of <> id),
  constraint reviewed_needs_reviewer
    check (status not in ('human_reviewed', 'published') or (reviewed_by is not null and reviewed_at is not null)),
  constraint published_needs_publisher
    check (status <> 'published' or (published_by is not null and published_at is not null)),
  constraint restricted_never_published
    check (not (sensitivity = 'restricted' and status = 'published')),
  constraint family_temple_needs_authorization
    check (site_type <> 'family_temple' or sensitivity = 'restricted' or publication_authorization is not null)
);
create index sacred_sites_district_idx on public.sacred_sites (district_id);
create index sacred_sites_status_idx on public.sacred_sites (status);
create index sacred_sites_type_idx on public.sacred_sites (site_type);
comment on column public.sacred_sites.status is 'Pipeline stage. A candidate is only a lead. Only published rows are public outside preview mode.';
comment on column public.sacred_sites.known_gaps is 'What research looked for and could not evidence. Shown publicly as honest gaps.';

-- Internal research notes live apart from the public row.
create table public.site_research (
  site_id            uuid primary key references public.sacred_sites(id) on delete cascade,
  research_notes     text,
  assigned_to        uuid references auth.users(id),
  last_researched_on date,
  updated_at         timestamptz not null default now()
);

create table public.site_names (
  id                 uuid primary key default gen_random_uuid(),
  site_id            uuid not null references public.sacred_sites(id) on delete cascade,
  language_code      text not null references public.languages(code),
  script             text not null check (script ~ '^[A-Z][a-z]{3}$'),
  name               text not null check (length(btrim(name)) > 0 and length(name) <= 300),
  kind               public.name_kind not null default 'alternate',
  origin             public.translation_origin not null default 'original',
  review             public.review_state not null default 'unreviewed',
  as_found_in_source boolean not null default false,
  source_id          uuid references public.sources(id),
  created_at         timestamptz not null default now(),
  unique (site_id, language_code, name)
);
create unique index site_names_one_primary on public.site_names (site_id, language_code) where kind = 'primary';
create index site_names_site_idx on public.site_names (site_id);
create index site_names_trgm on public.site_names using gin (lower(name) extensions.gin_trgm_ops);
comment on column public.site_names.as_found_in_source is 'True when this exact spelling was seen in the cited source. Original-language forms are never overwritten by translations.';

create table public.site_locations (
  id         uuid primary key default gen_random_uuid(),
  site_id    uuid not null references public.sacred_sites(id) on delete cascade,
  lat        numeric(9,6) not null check (lat between 6 and 37.5),
  lng        numeric(9,6) not null check (lng between 68 and 97.5),
  geog       extensions.geography(Point, 4326) generated always as
             (extensions.st_setsrid(extensions.st_makepoint(lng::double precision, lat::double precision), 4326)::extensions.geography) stored,
  accuracy   public.location_accuracy not null default 'unknown',
  method     text not null check (method in ('stated_in_source', 'tertiary_reference', 'field_survey', 'map_derived', 'geocoded')),
  is_primary boolean not null default false,
  source_id  uuid references public.sources(id),
  review     public.review_state not null default 'unreviewed',
  created_at timestamptz not null default now()
);
create unique index site_locations_one_primary on public.site_locations (site_id) where is_primary;
create index site_locations_site_idx on public.site_locations (site_id);
create index site_locations_geog_idx on public.site_locations using gist (geog);
comment on table public.site_locations is 'A site may have several recorded positions with different accuracy and provenance. Bounds are limited to India.';

-- ---------------------------------------------------------------------------
-- Deities, festivals, practices
-- ---------------------------------------------------------------------------
create table public.deities (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en          text not null,
  name_local       jsonb not null default '{}'::jsonb,
  alt_names        text[] not null default '{}',
  parent_deity_id  uuid references public.deities(id),
  review           public.review_state not null default 'unreviewed',
  created_at       timestamptz not null default now(),
  check (parent_deity_id is null or parent_deity_id <> id)
);

create table public.site_deities (
  site_id          uuid not null references public.sacred_sites(id) on delete cascade,
  deity_id         uuid not null references public.deities(id),
  role             text not null default 'presiding' check (role in ('presiding', 'subsidiary')),
  local_name       text,
  local_name_local jsonb not null default '{}'::jsonb,
  source_id        uuid references public.sources(id),
  note             text,
  created_at       timestamptz not null default now(),
  primary key (site_id, deity_id, role)
);
create index site_deities_deity_idx on public.site_deities (deity_id);

create table public.festivals (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en    text not null,
  name_local jsonb not null default '{}'::jsonb,
  kind       text not null default 'festival' check (kind in ('festival', 'observance')),
  review     public.review_state not null default 'unreviewed',
  created_at timestamptz not null default now()
);
comment on table public.festivals is 'General festivals and observances (for example Shivaratri, Ekadashi). A site-specific celebration is a site_festivals row.';

create table public.practices (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind       text not null check (kind in ('ritual', 'offering', 'observance', 'tradition', 'art_form')),
  name_en    text not null,
  name_local jsonb not null default '{}'::jsonb,
  review     public.review_state not null default 'unreviewed',
  created_at timestamptz not null default now()
);
comment on table public.practices is 'Rituals, offerings, observances, traditions and ritual art forms as shared vocabulary.';

-- ---------------------------------------------------------------------------
-- Claims and evidence
-- ---------------------------------------------------------------------------
create table public.claims (
  id            uuid primary key default gen_random_uuid(),
  site_id       uuid not null references public.sacred_sites(id) on delete cascade,
  claim_type    text not null references public.claim_types(code),
  statement     text not null check (length(btrim(statement)) between 10 and 2000),
  language_code text not null default 'en' references public.languages(code),
  status        public.claim_status not null default 'unverified',
  conflict_note text,
  origin        public.content_origin not null default 'human_research',
  origin_detail text,
  period_id     uuid references public.historical_periods(id),
  sort_order    smallint not null default 100,
  review        public.review_state not null default 'unreviewed',
  reviewed_by   uuid references auth.users(id),
  reviewed_at   timestamptz,
  verified_at   timestamptz,
  superseded_by uuid references public.claims(id),
  created_by    uuid references auth.users(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint verified_needs_human_reviewer
    check (status <> 'verified' or (reviewed_by is not null and verified_at is not null and review = 'human_reviewed')),
  constraint claim_not_own_successor check (superseded_by is null or superseded_by <> id)
);
create index claims_site_idx on public.claims (site_id);
create index claims_type_idx on public.claims (claim_type);
create index claims_status_idx on public.claims (status);
comment on table public.claims is 'One factual statement about a site, in its original language of composition, with its own evidence status.';
comment on column public.claims.status is 'verified is reserved for human reviewers and enforced by constraint and trigger.';

create table public.claim_evidence (
  id             uuid primary key default gen_random_uuid(),
  claim_id       uuid not null references public.claims(id) on delete cascade,
  source_id      uuid not null references public.sources(id) on delete restrict,
  locator        text,
  summary        text not null check (length(btrim(summary)) > 0),
  supports       boolean not null default true,
  quote          text check (quote is null or length(quote) <= 400),
  quote_language text references public.languages(code),
  accessed_on    date,
  created_at     timestamptz not null default now()
);
create unique index claim_evidence_unique on public.claim_evidence (claim_id, source_id, coalesce(locator, ''));
create index claim_evidence_source_idx on public.claim_evidence (source_id);
comment on column public.claim_evidence.summary is 'What the source says, in our own words. Quotes are short and optional, to respect copyright.';

create table public.claim_relations (
  claim_id         uuid not null references public.claims(id) on delete cascade,
  related_claim_id uuid not null references public.claims(id) on delete cascade,
  relation         text not null check (relation in ('conflicts_with', 'supports', 'supersedes')),
  note             text,
  created_at       timestamptz not null default now(),
  primary key (claim_id, related_claim_id, relation),
  check (claim_id <> related_claim_id)
);

create table public.claim_translations (
  claim_id      uuid not null references public.claims(id) on delete cascade,
  language_code text not null references public.languages(code),
  statement     text not null check (length(btrim(statement)) between 5 and 4000),
  origin        public.translation_origin not null
                check (origin in ('human_translation', 'machine_translation')),
  review        public.review_state not null default 'unreviewed',
  translated_by text,
  reviewed_by   uuid references auth.users(id),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (claim_id, language_code),
  check (review <> 'human_reviewed' or reviewed_by is not null)
);
comment on table public.claim_translations is 'Translations are stored beside the original statement and never replace it.';

create table public.site_texts (
  site_id        uuid not null references public.sacred_sites(id) on delete cascade,
  language_code  text not null references public.languages(code),
  kind           text not null default 'summary' check (kind in ('summary')),
  body           text not null check (length(btrim(body)) between 10 and 6000),
  text_origin    public.translation_origin not null default 'original',
  content_origin public.content_origin not null default 'human_research',
  review         public.review_state not null default 'unreviewed',
  reviewed_by    uuid references auth.users(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (site_id, language_code, kind),
  check (review <> 'human_reviewed' or reviewed_by is not null)
);

create table public.site_festivals (
  id          uuid primary key default gen_random_uuid(),
  site_id     uuid not null references public.sacred_sites(id) on delete cascade,
  festival_id uuid references public.festivals(id),
  name_en     text not null,
  name_local  jsonb not null default '{}'::jsonb,
  timing_text text,
  ml_month    smallint check (ml_month between 1 and 12),
  source_id   uuid references public.sources(id),
  claim_id    uuid references public.claims(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index site_festivals_site_idx on public.site_festivals (site_id);
comment on column public.site_festivals.ml_month is 'Malayalam calendar month, 1 = Chingam to 12 = Karkidakam, when a source states it.';

create table public.site_practices (
  site_id     uuid not null references public.sacred_sites(id) on delete cascade,
  practice_id uuid not null references public.practices(id),
  note        text,
  claim_id    uuid references public.claims(id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (site_id, practice_id)
);

create table public.media_assets (
  id              uuid primary key default gen_random_uuid(),
  site_id         uuid not null references public.sacred_sites(id) on delete cascade,
  kind            text not null default 'image' check (kind in ('image')),
  url             text not null check (url ~* '^https://'),
  storage_path    text,
  source_page_url text not null check (source_page_url ~* '^https?://'),
  author          text not null check (length(btrim(author)) > 0),
  licence         text not null check (length(btrim(licence)) > 0),
  licence_url     text check (licence_url is null or licence_url ~* '^https?://'),
  alt_text        text,
  is_primary      boolean not null default false,
  moderation      public.moderation_state not null default 'pending',
  source_id       uuid references public.sources(id),
  created_at      timestamptz not null default now()
);
create unique index media_assets_one_primary on public.media_assets (site_id) where is_primary;
create index media_assets_site_idx on public.media_assets (site_id);
comment on table public.media_assets is 'Images only with a recorded author, licence and source page. No licence, no image.';

-- ---------------------------------------------------------------------------
-- Community submissions, reviews, audit, settings
-- ---------------------------------------------------------------------------
create table public.submissions (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null check (kind in ('correction', 'new_information', 'new_site', 'image', 'other')),
  site_id         uuid references public.sacred_sites(id) on delete set null,
  claim_id        uuid references public.claims(id) on delete set null,
  subject         text check (subject is null or length(subject) <= 300),
  message         text not null check (length(btrim(message)) between 10 and 5000),
  evidence_url    text check (evidence_url is null or (evidence_url ~* '^https?://' and length(evidence_url) <= 1000)),
  evidence_note   text check (evidence_note is null or length(evidence_note) <= 2000),
  language_code   text not null default 'en' references public.languages(code),
  submitter_name  text check (submitter_name is null or length(submitter_name) <= 120),
  submitter_email text check (submitter_email is null or (length(submitter_email) <= 254 and submitter_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  submitted_by    uuid references auth.users(id) default auth.uid(),
  status          public.submission_status not null default 'new',
  moderator_note  text,
  handled_by      uuid references auth.users(id),
  handled_at      timestamptz,
  created_at      timestamptz not null default now()
);
create index submissions_status_idx on public.submissions (status, created_at desc);
create index submissions_site_idx on public.submissions (site_id);
comment on table public.submissions is 'Public corrections and contributions. They land here for moderation and never change a record directly.';

create table public.verification_reviews (
  id          uuid primary key default gen_random_uuid(),
  site_id     uuid references public.sacred_sites(id) on delete cascade,
  claim_id    uuid references public.claims(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id),
  decision    public.review_decision not null,
  from_status text,
  to_status   text,
  notes       text,
  created_at  timestamptz not null default now(),
  check (site_id is not null or claim_id is not null)
);
create index verification_reviews_site_idx on public.verification_reviews (site_id);
create index verification_reviews_claim_idx on public.verification_reviews (claim_id);

create table public.audit_log (
  id         bigint generated always as identity primary key,
  table_name text not null,
  row_pk     text,
  action     text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_data   jsonb,
  new_data   jsonb,
  actor      uuid,
  db_role    text not null default current_user,
  at         timestamptz not null default now()
);
create index audit_log_row_idx on public.audit_log (table_name, row_pk);
create index audit_log_at_idx on public.audit_log (at desc);
comment on table public.audit_log is 'Append-only history of changes to research content.';

create table public.app_settings (
  key         text primary key check (key ~ '^[a-z_]+$'),
  value       jsonb not null,
  description text,
  is_public   boolean not null default false,
  updated_by  uuid references auth.users(id),
  updated_at  timestamptz not null default now()
);

-- updated_at triggers
create trigger set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.sources for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.sacred_sites for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.site_research for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.claims for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.claim_translations for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.site_texts for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.app_settings for each row execute function public.set_updated_at();
