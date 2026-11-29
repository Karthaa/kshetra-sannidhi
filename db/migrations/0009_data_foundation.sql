-- Kshetra Sannidhi 0009: data foundation
-- Proposed on 29 November 2026. Rehearsed locally only (db/dryrun/check_0009.sql).
-- NOT applied to staging until the founder approves it.
--
-- What it adds, and why:
--   1. Licence and freshness fields on sources, evidence and statements, so the source and
--      licence inventory lives in the database and stale information can be found.
--   2. Taluk and local body (empty reference table, to be loaded from the government's Local
--      Government Directory), a postal address that must point at the statement that supports
--      it, and a kind for each map point (shrine, entrance, parking).
--   3. festival_occurrences: one row per festival per year, with a confirmation status. The
--      recurring festival stays in site_festivals; an estimate can never be stored as confirmed.
--   4. visiting_hours and visitor_facts: structured opening times, seasonal and festival-day
--      exceptions and facilities. Every row must point at a visitor-information statement,
--      so the statement's evidence and status apply field by field.
--   5. Two staff views: review_due (stale or due items) and record_coverage (what each record lacks).
--
-- New objects and new nullable columns only. No existing row is changed or deleted, no existing
-- policy is altered, and nothing here can make anything "verified".
-- Rollback: db/rollback/0009_data_foundation_rollback.sql

-- ---------------------------------------------------------------------------
-- 1. Licences and freshness
-- ---------------------------------------------------------------------------
create type public.reuse_permission as enum
  ('open_licence', 'public_domain', 'permission_granted', 'permission_required', 'not_allowed', 'unknown');

alter table public.sources
  add column licence_name        text check (licence_name is null or length(licence_name) <= 200),
  add column licence_url         text check (licence_url is null or licence_url ~* '^https?://'),
  add column attribution_text    text check (attribution_text is null or length(attribution_text) <= 500),
  add column commercial_reuse    public.reuse_permission not null default 'unknown',
  add column terms_checked_on    date,
  add column last_checked_on     date,
  add column check_interval_days smallint check (check_interval_days is null or check_interval_days between 7 and 3650);
comment on column public.sources.commercial_reuse is 'What the source''s own terms say about reuse beyond citing and summarising. unknown until a person reads the terms. Citing and summarising in our own words does not depend on this.';
comment on column public.sources.last_checked_on is 'When a person last opened the source and confirmed it still says what we cite. accessed_on is when it was first opened.';

alter table public.claim_evidence
  add column last_checked_on date;
comment on column public.claim_evidence.last_checked_on is 'When this evidence was last re-read against the source. Null means only accessed_on is known.';

alter table public.claims
  add column next_review_on date;
comment on column public.claims.next_review_on is 'When a person should check this statement again. Visitor information defaults to a year after its evidence was read (see review_due).';

-- ---------------------------------------------------------------------------
-- 2. Places: taluk, local body, address, kinds of map point
-- ---------------------------------------------------------------------------
create table public.admin_areas (
  id               uuid primary key default gen_random_uuid(),
  kind             text not null check (kind in ('taluk', 'block', 'local_body', 'village')),
  local_body_kind  text check (local_body_kind is null or local_body_kind in
                     ('grama_panchayat', 'municipality', 'municipal_corporation', 'township')),
  district_id      smallint not null references public.districts(id),
  parent_id        uuid references public.admin_areas(id),
  name_en          text not null check (length(btrim(name_en)) between 1 and 200),
  name_local       jsonb not null default '{}'::jsonb,
  lgd_code         text check (lgd_code is null or lgd_code ~ '^[0-9]{1,10}$'),
  source_id        uuid not null references public.sources(id),
  created_at       timestamptz not null default now(),
  constraint local_body_kind_only_for_local_bodies check ((kind = 'local_body') = (local_body_kind is not null)),
  constraint admin_area_not_own_parent check (parent_id is null or parent_id <> id)
);
create unique index admin_areas_lgd_unique on public.admin_areas (kind, lgd_code) where lgd_code is not null;
create unique index admin_areas_name_unique on public.admin_areas (district_id, kind, lower(name_en));
create index admin_areas_parent_idx on public.admin_areas (parent_id);
comment on table public.admin_areas is 'Taluks, blocks, local bodies and villages, loaded from a published government directory (source_id is required). Empty until that load is approved.';

alter table public.sacred_sites
  add column taluk_id             uuid references public.admin_areas(id),
  add column local_body_id        uuid references public.admin_areas(id),
  add column postal_address       text check (postal_address is null or length(btrim(postal_address)) between 5 and 400),
  add column postal_address_local jsonb not null default '{}'::jsonb,
  add column address_claim_id     uuid references public.claims(id) on delete set null,
  add constraint address_needs_statement check (postal_address is null or address_claim_id is not null);
create index sacred_sites_taluk_idx on public.sacred_sites (taluk_id) where taluk_id is not null;
create index sacred_sites_local_body_idx on public.sacred_sites (local_body_id) where local_body_id is not null;
comment on column public.sacred_sites.address_claim_id is 'The location statement whose evidence supports the address. An address is only shown with its statement''s status.';

alter table public.site_locations
  add column point_kind text not null default 'shrine'
    check (point_kind in ('shrine', 'entrance', 'parking', 'other'));
comment on column public.site_locations.point_kind is 'What the point marks. Existing rows are the shrine itself.';

-- ---------------------------------------------------------------------------
-- 3. Festival occurrences (one row per festival per year)
-- ---------------------------------------------------------------------------
create type public.occurrence_status as enum
  ('authority_confirmed', 'source_documented', 'expected', 'awaiting_verification', 'changed', 'cancelled');
create type public.occurrence_basis as enum
  ('announced_by_authority', 'published_source', 'estimated_from_calendar', 'estimated_from_previous_year');

create table public.festival_occurrences (
  id                   uuid primary key default gen_random_uuid(),
  site_festival_id     uuid not null references public.site_festivals(id) on delete cascade,
  site_id              uuid not null references public.sacred_sites(id) on delete cascade,
  year                 smallint not null check (year between 1900 and 2200),
  ml_year              smallint check (ml_year is null or ml_year between 1000 and 1400),
  starts_on            date,
  ends_on              date,
  date_text            text check (date_text is null or length(date_text) <= 300),
  status               public.occurrence_status not null default 'awaiting_verification',
  basis                public.occurrence_basis not null,
  source_id            uuid references public.sources(id),
  claim_id             uuid references public.claims(id) on delete set null,
  pc_observance_date_id uuid references public.pc_observance_dates(id) on delete set null,
  schedule_note        text check (schedule_note is null or length(schedule_note) <= 2000),
  visitor_note         text check (visitor_note is null or length(visitor_note) <= 2000),
  announced_on         date,
  last_checked_on      date,
  next_review_on       date,
  status_note          text check (status_note is null or length(status_note) <= 500),
  reviewed_by          uuid references auth.users(id),
  reviewed_at          timestamptz,
  created_by           uuid references auth.users(id) default auth.uid(),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint occurrence_dates_in_order check (ends_on is null or (starts_on is not null and ends_on >= starts_on)),
  constraint occurrence_has_date check (starts_on is not null or date_text is not null),
  constraint occurrence_year_matches check (starts_on is null or extract(year from starts_on)::int between year - 1 and year),
  -- An estimate is only ever "expected". It can never be shown as documented or confirmed.
  constraint estimate_is_only_expected check (
    basis not in ('estimated_from_calendar', 'estimated_from_previous_year') or status in ('expected', 'cancelled')),
  constraint estimate_from_calendar_needs_date_row check (
    basis <> 'estimated_from_calendar' or pc_observance_date_id is not null),
  constraint documented_needs_source check (
    status not in ('authority_confirmed', 'source_documented', 'changed', 'cancelled') or source_id is not null),
  constraint confirmed_needs_announcement check (
    status <> 'authority_confirmed' or basis = 'announced_by_authority'),
  constraint confirmed_needs_reviewer check (
    status <> 'authority_confirmed' or (reviewed_by is not null and reviewed_at is not null))
);
create unique index festival_occurrences_one_per_year on public.festival_occurrences (site_festival_id, year, coalesce(starts_on, '0001-01-01'::date));
create index festival_occurrences_date_idx on public.festival_occurrences (starts_on) where starts_on is not null;
create index festival_occurrences_site_idx on public.festival_occurrences (site_id, year);
comment on table public.festival_occurrences is 'A festival in a given year. Recurring facts (name, usual month, significance) stay in site_festivals and claims.';
comment on column public.festival_occurrences.status is 'authority_confirmed: the temple or its Devaswom announced these dates, and a reviewer checked the announcement. source_documented: a dated published source gives them. expected: an estimate, never presented as confirmed. awaiting_verification: staff only.';

-- site_id must be the festival's own site.
create or replace function public.check_occurrence() returns trigger
language plpgsql set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  cat text;
begin
  if not exists (select 1 from public.site_festivals f where f.id = new.site_festival_id and f.site_id = new.site_id) then
    raise exception 'site_id must be the site of the festival' using errcode = '23514';
  end if;
  if new.status = 'authority_confirmed'
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    if uid is not null and not public.has_role('reviewer') then
      raise exception 'only reviewers can mark dates as confirmed by the authority' using errcode = '42501';
    end if;
    select s.category into cat from public.sources s where s.id = new.source_id;
    if cat is distinct from 'official_temple' and cat is distinct from 'devaswom_board' and cat is distinct from 'government' then
      raise exception 'authority confirmation needs a temple, Devaswom or government source' using errcode = '23514';
    end if;
    if uid is not null then
      new.reviewed_by := uid;
      new.reviewed_at := now();
    end if;
  elsif tg_op = 'UPDATE' and old.status = 'authority_confirmed' and new.status = 'authority_confirmed'
        and (new.starts_on, new.ends_on, new.date_text, new.source_id, new.year)
            is distinct from (old.starts_on, old.ends_on, old.date_text, old.source_id, old.year)
        and uid is not null and not public.has_role('reviewer') then
    -- Confirmed dates change only through a reviewer, or by moving the row back to another status.
    raise exception 'only reviewers can change confirmed dates' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger check_occurrence before insert or update on public.festival_occurrences
  for each row execute function public.check_occurrence();
create trigger set_updated_at before update on public.festival_occurrences
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Visiting hours and visitor facts (each row backed by a statement)
-- ---------------------------------------------------------------------------
create table public.visiting_hours (
  id                     uuid primary key default gen_random_uuid(),
  site_id                uuid not null references public.sacred_sites(id) on delete cascade,
  claim_id               uuid not null references public.claims(id) on delete cascade,
  applies                text not null default 'regular'
                           check (applies in ('regular', 'seasonal', 'special_day', 'festival')),
  weekdays               smallint[] check (weekdays is null or (weekdays <@ array[1,2,3,4,5,6,7]::smallint[] and cardinality(weekdays) between 1 and 7)),
  valid_from             date,
  valid_to               date,
  ml_months              smallint[] check (ml_months is null or ml_months <@ array[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]),
  festival_occurrence_id uuid references public.festival_occurrences(id) on delete cascade,
  session                text not null check (session in ('morning', 'midday', 'evening', 'night', 'full_day')),
  opens_at               time,
  closes_at              time,
  is_closed              boolean not null default false,
  note                   text check (note is null or length(note) <= 500),
  note_local             jsonb not null default '{}'::jsonb,
  sort_order             smallint not null default 100,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint hours_have_times check (is_closed or (opens_at is not null and closes_at is not null)),
  constraint hours_period_in_order check (valid_to is null or valid_from is null or valid_to >= valid_from),
  constraint festival_hours_need_occurrence check ((applies = 'festival') = (festival_occurrence_id is not null))
);
create index visiting_hours_site_idx on public.visiting_hours (site_id);
comment on table public.visiting_hours is 'Opening sessions as the cited source states them. weekdays use ISO numbers (1 = Monday). No default timings exist: a site with no rows shows "not yet documented".';

create table public.visitor_facts (
  id         uuid primary key default gen_random_uuid(),
  site_id    uuid not null references public.sacred_sites(id) on delete cascade,
  claim_id   uuid not null references public.claims(id) on delete cascade,
  topic      text not null check (topic in ('dress_code', 'photography', 'entry', 'parking', 'restrooms',
                                            'drinking_water', 'step_free_access', 'footwear', 'mobile_phones',
                                            'contact_phone', 'official_website', 'nearest_railway', 'nearest_bus')),
  value      text not null check (length(btrim(value)) between 1 and 500),
  value_local jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, topic, value)
);
create index visitor_facts_site_idx on public.visitor_facts (site_id);
comment on table public.visitor_facts is 'Facilities and rules, each in the words of a cited statement. A topic with no row is "not yet documented", never assumed.';

-- The statement behind a row must belong to the same site.
create or replace function public.check_backing_claim() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.claims c where c.id = new.claim_id and c.site_id = new.site_id) then
    raise exception 'the supporting statement must belong to the same site' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger check_backing_claim before insert or update on public.visiting_hours
  for each row execute function public.check_backing_claim();
create trigger check_backing_claim before insert or update on public.visitor_facts
  for each row execute function public.check_backing_claim();
create trigger set_updated_at before update on public.visiting_hours for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.visitor_facts for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Change log and access rules
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['admin_areas', 'festival_occurrences', 'visiting_hours', 'visitor_facts'] loop
    execute format('create trigger audit_row after insert or update or delete on public.%I for each row execute function public.audit_row()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Reference data: everyone reads; editors maintain.
create policy admin_areas_read on public.admin_areas for select to anon, authenticated using (true);
create policy admin_areas_insert on public.admin_areas for insert to authenticated with check ((select public.has_role('editor')));
create policy admin_areas_update on public.admin_areas for update to authenticated
  using ((select public.has_role('editor'))) with check ((select public.has_role('editor')));
create policy admin_areas_delete on public.admin_areas for delete to authenticated using ((select public.has_role('admin')));
grant select on public.admin_areas to anon, authenticated;
grant insert, update, delete on public.admin_areas to authenticated;

-- Occurrences: the public sees them when the site is visible and they are not awaiting checks.
create policy occurrences_read on public.festival_occurrences for select to anon, authenticated
  using (exists (select 1 from public.sacred_sites s where s.id = site_id)
         and (status <> 'awaiting_verification' or (select public.is_staff())));
create policy occurrences_insert on public.festival_occurrences for insert to authenticated with check (public.can_edit_site(site_id));
create policy occurrences_update on public.festival_occurrences for update to authenticated
  using (public.can_edit_site(site_id)) with check (public.can_edit_site(site_id));
create policy occurrences_delete on public.festival_occurrences for delete to authenticated using ((select public.has_role('editor')));
grant select on public.festival_occurrences to anon, authenticated;
-- reviewed_by and reviewed_at are set only by the trigger.
grant insert (id, site_festival_id, site_id, year, ml_year, starts_on, ends_on, date_text, status, basis, source_id,
              claim_id, pc_observance_date_id, schedule_note, visitor_note, announced_on, last_checked_on,
              next_review_on, status_note),
      update (year, ml_year, starts_on, ends_on, date_text, status, basis, source_id, claim_id, pc_observance_date_id,
              schedule_note, visitor_note, announced_on, last_checked_on, next_review_on, status_note),
      delete
  on public.festival_occurrences to authenticated;

-- Hours and facts: visible exactly when their statement is visible.
do $$
declare t text;
begin
  foreach t in array array['visiting_hours', 'visitor_facts'] loop
    execute format('create policy public_read on public.%I for select to anon, authenticated using (exists (select 1 from public.claims c where c.id = claim_id))', t);
    execute format('create policy staff_insert on public.%I for insert to authenticated with check (public.can_edit_site(site_id))', t);
    execute format('create policy staff_update on public.%I for update to authenticated using (public.can_edit_site(site_id)) with check (public.can_edit_site(site_id))', t);
    execute format('create policy staff_delete on public.%I for delete to authenticated using (public.can_edit_site(site_id))', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 6. Staff views: what is due for review, and what each record lacks
-- ---------------------------------------------------------------------------
-- security_invoker: each reader sees only what row level security already lets them see.
create view public.review_due with (security_invoker = true) as
  select 'statement'::text as item_kind, c.id as item_id, c.site_id,
         coalesce(c.next_review_on, (max(coalesce(e.last_checked_on, e.accessed_on)) + 365)) as due_on,
         case when c.next_review_on is not null then 'review date set'
              else 'visitor information read more than a year ago' end as reason
    from public.claims c
    left join public.claim_evidence e on e.claim_id = c.id
   where (select public.is_staff())
     and (c.next_review_on is not null or c.claim_type = 'visitor_info')
   group by c.id
  having coalesce(c.next_review_on, (max(coalesce(e.last_checked_on, e.accessed_on)) + 365)) <= current_date + 30
  union all
  select 'festival_date', o.id, o.site_id, coalesce(o.next_review_on, o.starts_on - 30),
         case when o.status in ('expected', 'awaiting_verification') then 'date not yet documented, festival is near'
              else 'review date reached' end
    from public.festival_occurrences o
   where (select public.is_staff())
     and o.status not in ('cancelled')
     and coalesce(o.next_review_on, o.starts_on - 30) <= current_date
     and (o.starts_on is null or o.starts_on >= current_date - 1)
  union all
  select 'source', s.id, null::uuid, coalesce(s.last_checked_on, s.accessed_on) + s.check_interval_days,
         'source check interval passed'
    from public.sources s
   where (select public.is_staff())
     and s.check_interval_days is not null
     and coalesce(s.last_checked_on, s.accessed_on) + s.check_interval_days <= current_date;
comment on view public.review_due is 'Staff work list: statements, festival dates and sources due for a fresh check within 30 days or overdue.';

create view public.record_coverage with (security_invoker = true) as
  select s.id as site_id, s.slug, s.status,
         exists (select 1 from public.site_names n where n.site_id = s.id and n.language_code = 'ml') as has_malayalam_name,
         exists (select 1 from public.site_locations l where l.site_id = s.id) as has_position,
         exists (select 1 from public.site_locations l where l.site_id = s.id
                  and l.accuracy in ('exact_structure', 'premises')) as has_precise_position,
         exists (select 1 from public.media_assets m where m.site_id = s.id) as has_photograph,
         exists (select 1 from public.visiting_hours h where h.site_id = s.id) as has_hours,
         exists (select 1 from public.festival_occurrences o where o.site_id = s.id and o.starts_on >= current_date
                  and o.status in ('authority_confirmed', 'source_documented')) as has_documented_upcoming_festival,
         s.taluk_id is not null as has_taluk,
         (select count(*) from public.claims c where c.site_id = s.id) as statements,
         (select count(*) from public.claims c where c.site_id = s.id and c.status = 'multi_source') as multi_source_statements
    from public.sacred_sites s
   where (select public.is_staff());
comment on view public.record_coverage is 'Staff only: which basic fields each record still lacks, to plan research by gap rather than by record count.';

-- Supabase gives new objects in public to anon by default, so take that away first.
revoke all on public.review_due, public.record_coverage from anon, authenticated;
grant select on public.review_due, public.record_coverage to authenticated;
