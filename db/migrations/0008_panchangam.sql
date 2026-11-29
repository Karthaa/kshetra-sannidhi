-- 0008_panchangam.sql
-- Malayalam calendar and Kerala Panchangam: calculated days, the almanacs they are
-- compared with, observance dates, and the editors' decisions on them.
--
-- Four rules are built into the tables:
--   1. Every calculated value names its convention and its generation run, so the method,
--      library and version, place, time zone and time of generation are always known.
--      A convention never changes once written: a new rule or constant is a new convention.
--   2. Nothing here can become "Verified". No table refers to claims, and the highest state
--      an observance date can reach is approved for display, which only a reviewer or above
--      can record, with a note, through pc_reviews.
--   3. Values read from a printed almanac are copyright material and are kept for comparison
--      only. The public can never read pc_published_values or pc_comparisons.
--   4. An observance date starts as pending, whoever writes it, and its state equals its
--      newest review.
--
-- New objects only. No existing table, row or policy changes, except that the change log
-- learns to label rows that are keyed by a code. Run once.
-- To undo: db/rollback/0008_panchangam_rollback.sql

create type public.pc_span_kind         as enum ('tithi', 'nakshatra', 'yoga', 'karana', 'rasi');
create type public.pc_validation_status as enum ('unvalidated', 'compared', 'discrepancies_open');
create type public.pc_licence_status    as enum ('none', 'compare_only', 'licensed');
create type public.pc_observance_origin as enum ('computed', 'published', 'temple');
create type public.pc_observance_status as enum ('pending', 'reviewed', 'approved', 'rejected');
create type public.pc_comparison_status as enum ('match', 'differs', 'explained');

-- ---------------------------------------------------------------------------
-- 1. Conventions and reference places
-- ---------------------------------------------------------------------------
create table public.pc_conventions (
  code                 text primary key check (code ~ '^[A-Za-z0-9][A-Za-z0-9.-]{2,60}$'),
  label                text not null check (length(btrim(label)) between 1 and 300),
  library_name         text not null check (length(library_name) <= 100),
  library_version      text not null check (length(library_version) <= 40),
  ayanamsa_name        text not null default 'Lahiri (Chitrapaksha)',
  ayanamsa_at_epoch    numeric(12, 9) not null,
  ayanamsa_epoch_jd    numeric(12, 4) not null,
  sunrise_altitude_deg numeric(8, 5) not null,
  sunrise_definition   text not null check (length(sunrise_definition) <= 300),
  month_start_rule     text not null check (month_start_rule in ('three-fifths-daytime', 'sunset')),
  ekadashi_rule        text not null check (ekadashi_rule in ('sunrise', 'arunodaya', 'six-nazhika')),
  arunodaya_minutes    smallint not null check (arunodaya_minutes between 0 and 240),
  time_zone            text not null default 'Asia/Kolkata' check (time_zone = 'Asia/Kolkata'),
  calibration_note     text check (calibration_note is null or length(calibration_note) <= 2000),
  created_by           uuid references auth.users(id) default auth.uid(),
  created_at           timestamptz not null default now()
);
comment on table public.pc_conventions is 'A named calculation convention. Never edited: a change of rule, constant or library version is a new row.';
comment on column public.pc_conventions.ayanamsa_at_epoch is 'Mean ayanamsa in degrees at ayanamsa_epoch_jd. Nutation is added at each instant.';
comment on column public.pc_conventions.sunrise_altitude_deg is 'Geometric altitude of the Sun''s centre at sunrise and sunset (refraction plus semi-diameter).';

create table public.pc_locations (
  code        text primary key check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en     text not null check (length(btrim(name_en)) between 1 and 120),
  name_ml     text check (name_ml is null or length(name_ml) <= 120),
  latitude    numeric(8, 5) not null check (latitude between -90 and 90),
  longitude   numeric(8, 5) not null check (longitude between -180 and 180),
  elevation_m integer not null default 0 check (elevation_m between -500 and 9000),
  time_zone   text not null default 'Asia/Kolkata' check (time_zone = 'Asia/Kolkata'),
  is_default  boolean not null default false,
  created_at  timestamptz not null default now()
);
create unique index pc_locations_one_default on public.pc_locations (is_default) where is_default;
comment on table public.pc_locations is 'Reference places for sunrise-dependent values. One is the default (Thrissur).';

-- ---------------------------------------------------------------------------
-- 2. Generation runs, spans and days
-- ---------------------------------------------------------------------------
create table public.pc_generation_runs (
  id                uuid primary key default gen_random_uuid(),
  convention_code   text not null references public.pc_conventions(code),
  location_code     text references public.pc_locations(code),
  covers_from       date not null,
  covers_to         date not null,
  library_name      text not null,
  library_version   text not null,
  generator_version text not null check (length(generator_version) <= 40),
  generated_at      timestamptz not null,
  generated_by      uuid references auth.users(id) default auth.uid(),
  checksum_sha256   text not null check (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  row_count         integer not null check (row_count >= 0),
  validation_status public.pc_validation_status not null default 'unvalidated',
  validation_note   text check (validation_note is null or length(validation_note) <= 4000),
  created_at        timestamptz not null default now(),
  constraint run_range_ordered check (covers_to >= covers_from),
  constraint run_range_bounded check (covers_to - covers_from <= 3700)
);
create index pc_generation_runs_conv_idx on public.pc_generation_runs (convention_code, covers_from);
comment on table public.pc_generation_runs is 'One batch of calculated rows: which convention, place, range, library and version, when, by whom, and a checksum of what was written.';
comment on column public.pc_generation_runs.location_code is 'Empty for a run of spans, which are the same instants everywhere.';
comment on column public.pc_generation_runs.validation_status is 'unvalidated until a reviewer records a comparison through pc_reviews. Never "verified".';

create table public.pc_spans (
  id              bigint generated always as identity primary key,
  convention_code text not null references public.pc_conventions(code),
  run_id          uuid not null references public.pc_generation_runs(id) on delete cascade,
  kind            public.pc_span_kind not null,
  number          smallint not null,
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  constraint span_ordered check (ends_at > starts_at),
  constraint span_number_in_range check (
    case kind when 'tithi' then number between 1 and 30
              when 'karana' then number between 1 and 60
              when 'rasi' then number between 0 and 11
              else number between 1 and 27 end)
);
create unique index pc_spans_unique on public.pc_spans (convention_code, kind, starts_at);
create index pc_spans_lookup on public.pc_spans (convention_code, kind, ends_at);
comment on table public.pc_spans is 'Tithi, nakshatra, yoga, karana and solar-sign intervals in UTC. Stored once per convention, not per place.';
comment on column public.pc_spans.number is 'tithi 1-30, nakshatra and yoga 1-27, karana 1-60 within the lunar month, rasi 0 (Mesha) to 11 (Meena).';

create table public.pc_days (
  convention_code    text not null references public.pc_conventions(code),
  location_code      text not null references public.pc_locations(code),
  civil_date         date not null,
  run_id             uuid not null references public.pc_generation_runs(id) on delete cascade,
  ml_year            smallint not null check (ml_year between 1000 and 1400),
  ml_month           smallint not null check (ml_month between 1 and 12),
  ml_day             smallint not null check (ml_day between 1 and 32),
  month_rule_differs boolean not null default false,
  sunrise            timestamptz not null,
  sunset             timestamptz not null,
  tithi_at_sunrise     smallint not null check (tithi_at_sunrise between 1 and 30),
  nakshatra_at_sunrise smallint not null check (nakshatra_at_sunrise between 1 and 27),
  yoga_at_sunrise      smallint not null check (yoga_at_sunrise between 1 and 27),
  karana_at_sunrise    smallint not null check (karana_at_sunrise between 1 and 60),
  primary key (convention_code, location_code, civil_date),
  constraint day_sun_ordered check (sunset > sunrise)
);
create index pc_days_ml_idx on public.pc_days (convention_code, location_code, ml_year, ml_month, ml_day);
comment on table public.pc_days is 'One Panchangam day (sunrise to sunrise) per date, place and convention. ml_month 1 = Chingam.';
comment on column public.pc_days.month_rule_differs is 'True when the other Kerala month rule (sunset instead of three fifths of daytime) would number this date differently. The calendar says so.';

-- ---------------------------------------------------------------------------
-- 3. Almanacs, editions and values read from them (staff only)
-- ---------------------------------------------------------------------------
create table public.pc_publications (
  id         uuid primary key default gen_random_uuid(),
  name_en    text not null check (length(btrim(name_en)) between 1 and 200),
  name_ml    text check (name_ml is null or length(name_ml) <= 200),
  publisher  text check (publisher is null or length(publisher) <= 200),
  source_id  uuid references public.sources(id) on delete set null,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
comment on table public.pc_publications is 'A printed or published almanac (for example the Rashtriya Panchang, or a Kerala Panchangam).';

create table public.pc_editions (
  id                uuid primary key default gen_random_uuid(),
  publication_id    uuid not null references public.pc_publications(id) on delete cascade,
  edition_label     text not null check (length(btrim(edition_label)) between 1 and 120),
  kollavarsham_year smallint check (kollavarsham_year is null or kollavarsham_year between 1000 and 1400),
  covers_from       date,
  covers_to         date,
  reference_place   text check (reference_place is null or length(reference_place) <= 200),
  stated_method     text check (stated_method is null or length(stated_method) <= 1000),
  copy_held         boolean not null default false,
  licence_status    public.pc_licence_status not null default 'none',
  licence_note      text check (licence_note is null or length(licence_note) <= 2000),
  created_by        uuid references auth.users(id) default auth.uid(),
  created_at        timestamptz not null default now(),
  constraint edition_range_ordered check (covers_to is null or covers_from is null or covers_to >= covers_from)
);
create unique index pc_editions_unique on public.pc_editions (publication_id, edition_label);
comment on column public.pc_editions.licence_status is 'none: we may cite it only. compare_only: we may read values to check our calculation. licensed: written permission to show its values.';

create table public.pc_published_values (
  id         bigint generated always as identity primary key,
  edition_id uuid not null references public.pc_editions(id) on delete cascade,
  civil_date date not null,
  field      text not null check (field in ('tithi_end', 'nakshatra_end', 'yoga_end', 'karana_end', 'sankramam',
                                            'month_start', 'sunrise', 'sunset', 'observance')),
  value_text text not null check (length(btrim(value_text)) between 1 and 300),
  page       text check (page is null or length(page) <= 40),
  entered_by uuid not null references auth.users(id) default auth.uid(),
  entered_at timestamptz not null default now()
);
create index pc_published_values_idx on public.pc_published_values (edition_id, civil_date);
comment on table public.pc_published_values is 'Values as printed in a held edition, for comparison only. Copyright material: staff only, never shown or exported.';

-- ---------------------------------------------------------------------------
-- 4. Observances
-- ---------------------------------------------------------------------------
create table public.pc_observance_types (
  code           text primary key check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en        text not null check (length(btrim(name_en)) between 1 and 120),
  name_ml        text check (name_ml is null or length(name_ml) <= 120),
  explanation_en text check (explanation_en is null or length(explanation_en) <= 4000),
  explanation_ml text check (explanation_ml is null or length(explanation_ml) <= 4000),
  rule_variants  jsonb not null default '[]'::jsonb check (jsonb_typeof(rule_variants) = 'array'),
  default_rule   text check (default_rule is null or length(default_rule) <= 60),
  festival_id    uuid references public.festivals(id) on delete set null,
  review         public.review_state not null default 'unreviewed',
  created_at     timestamptz not null default now()
);
comment on table public.pc_observance_types is 'Kinds of observance (Ekadashi, Pradosham, Vavu, Mandalam start...), the rules that can date them, and which rule is shown by default.';

create table public.pc_observance_dates (
  id               uuid primary key default gen_random_uuid(),
  type_code        text not null references public.pc_observance_types(code),
  civil_date       date not null,
  location_code    text references public.pc_locations(code),
  origin           public.pc_observance_origin not null,
  run_id           uuid references public.pc_generation_runs(id) on delete cascade,
  edition_id       uuid references public.pc_editions(id) on delete cascade,
  source_id        uuid references public.sources(id) on delete set null,
  rule_variant     text check (rule_variant is null or length(rule_variant) <= 60),
  festival_id      uuid references public.festivals(id) on delete set null,
  site_festival_id uuid references public.site_festivals(id) on delete set null,
  site_id          uuid references public.sacred_sites(id) on delete cascade,
  conflict_group   uuid,
  note             text check (note is null or length(note) <= 1000),
  status           public.pc_observance_status not null default 'pending',
  reviewed_by      uuid references auth.users(id),
  reviewed_at      timestamptz,
  created_by       uuid references auth.users(id) default auth.uid(),
  created_at       timestamptz not null default now(),
  constraint computed_needs_run   check (origin <> 'computed'  or run_id is not null),
  constraint published_needs_edition check (origin <> 'published' or edition_id is not null),
  constraint temple_needs_source  check (origin <> 'temple'    or source_id is not null),
  constraint approved_needs_reviewer check (status <> 'approved' or (reviewed_by is not null and reviewed_at is not null))
);
create index pc_observance_dates_date_idx on public.pc_observance_dates (civil_date, type_code);
create index pc_observance_dates_conflict_idx on public.pc_observance_dates (conflict_group) where conflict_group is not null;
comment on column public.pc_observance_dates.conflict_group is 'Rows with the same value are the same observance dated differently by different sources or rules. The calendar shows "Sources differ".';
comment on column public.pc_observance_dates.status is 'pending until a reviewer decides. It always equals the newest pc_reviews row for this date. approved means approved for display, never verified.';

-- ---------------------------------------------------------------------------
-- 5. Comparisons (staff only) and reviews
-- ---------------------------------------------------------------------------
create table public.pc_comparisons (
  id                 bigint generated always as identity primary key,
  run_id             uuid not null references public.pc_generation_runs(id) on delete cascade,
  edition_id         uuid not null references public.pc_editions(id) on delete cascade,
  published_value_id bigint references public.pc_published_values(id) on delete cascade,
  civil_date         date not null,
  field              text not null check (length(field) <= 40),
  difference_minutes numeric(8, 2),
  difference_days    smallint,
  status             public.pc_comparison_status not null,
  explanation        text check (explanation is null or length(explanation) <= 2000),
  created_by         uuid references auth.users(id) default auth.uid(),
  created_at         timestamptz not null default now(),
  constraint explained_needs_reason check (status <> 'explained' or length(btrim(coalesce(explanation, ''))) >= 3)
);
create index pc_comparisons_run_idx on public.pc_comparisons (run_id, status);
comment on table public.pc_comparisons is 'Our value against an almanac''s, field by field. Staff only, because it reveals the printed values.';

create table public.pc_reviews (
  id          bigint generated always as identity primary key,
  target      text not null check (target in ('observance_date', 'generation_run')),
  target_id   uuid not null,
  decision    text not null,
  note        text not null check (length(btrim(note)) between 3 and 2000),
  decided_by  uuid not null references auth.users(id) default auth.uid(),
  decided_at  timestamptz not null default now(),
  constraint decision_fits_target check (
    (target = 'observance_date' and decision in ('pending', 'reviewed', 'approved', 'rejected'))
    or (target = 'generation_run' and decision in ('unvalidated', 'compared', 'discrepancies_open')))
);
create index pc_reviews_target_idx on public.pc_reviews (target, target_id, id desc);
comment on table public.pc_reviews is 'Every decision on an observance date or a generation run, with its note. Added to, never edited. A correction is a new row.';

-- A new review sets the state of what it names. The person it names must be an active
-- reviewer or above, whichever way the row arrives.
create or replace function public.apply_pc_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p
                  where p.id = new.decided_by and p.is_active and p.role >= 'reviewer'::public.staff_role) then
    raise exception 'only a reviewer can record a calendar decision' using errcode = '42501';
  end if;
  perform set_config('ks.pc_review', 'on', true);
  if new.target = 'observance_date' then
    update public.pc_observance_dates
       set status = new.decision::public.pc_observance_status, reviewed_by = new.decided_by, reviewed_at = new.decided_at
     where id = new.target_id;
  else
    update public.pc_generation_runs
       set validation_status = new.decision::public.pc_validation_status, validation_note = new.note
     where id = new.target_id;
  end if;
  if not found then
    raise exception 'no % with id %', new.target, new.target_id using errcode = '23503';
  end if;
  perform set_config('ks.pc_review', '', true);
  return new;
end $$;
create trigger apply_pc_review after insert on public.pc_reviews
  for each row execute function public.apply_pc_review();

-- State columns change only through a review. A row cannot arrive approved or validated.
create or replace function public.guard_pc_state() returns trigger
language plpgsql security definer set search_path = '' as $$
declare via_review boolean := coalesce(current_setting('ks.pc_review', true), '') = 'on';
begin
  if tg_table_name = 'pc_observance_dates' then
    if tg_op = 'INSERT' and (new.status <> 'pending' or new.reviewed_by is not null or new.reviewed_at is not null) then
      raise exception 'an observance date starts as pending' using errcode = '23514';
    end if;
    if tg_op = 'UPDATE' and not via_review and (new.status is distinct from old.status
        or new.reviewed_by is distinct from old.reviewed_by or new.reviewed_at is distinct from old.reviewed_at) then
      raise exception 'the state of an observance date changes only by recording a review' using errcode = '23514';
    end if;
    -- Any change to what a reviewed date says sends it back to the queue.
    if tg_op = 'UPDATE' and not via_review and old.status <> 'pending'
       and (new.civil_date, new.type_code, new.rule_variant, new.origin) is distinct from
           (old.civil_date, old.type_code, old.rule_variant, old.origin) then
      raise exception 'a reviewed observance date cannot be changed; add a new row and review it' using errcode = '23514';
    end if;
  else
    if tg_op = 'INSERT' and new.validation_status <> 'unvalidated' then
      raise exception 'a generation run starts as unvalidated' using errcode = '23514';
    end if;
    if tg_op = 'UPDATE' and not via_review and new.validation_status is distinct from old.validation_status then
      raise exception 'the validation status of a run changes only by recording a review' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger guard_pc_state before insert or update on public.pc_observance_dates
  for each row execute function public.guard_pc_state();
create trigger guard_pc_state before insert or update on public.pc_generation_runs
  for each row execute function public.guard_pc_state();

-- Conventions are immutable.
create or replace function public.forbid_pc_convention_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'a convention is never edited; add a new convention' using errcode = '23514';
end $$;
create trigger forbid_pc_convention_change before update on public.pc_conventions
  for each row execute function public.forbid_pc_convention_change();

revoke all on function public.apply_pc_review() from public, anon, authenticated;
revoke all on function public.guard_pc_state() from public, anon, authenticated;
revoke all on function public.forbid_pc_convention_change() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Change log
-- ---------------------------------------------------------------------------
-- The same function as in 0007, with one addition: a row keyed by a code is labelled by it.
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  j_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  j_new jsonb := case when tg_op in ('UPDATE', 'INSERT') then to_jsonb(new) end;
  j     jsonb := coalesce(j_new, j_old);
begin
  if tg_table_name = 'submissions' then
    -- The log records what a moderator did, not who wrote in.
    j_old := j_old - 'submitter_name' - 'submitter_email';
    j_new := j_new - 'submitter_name' - 'submitter_email';
  end if;
  insert into public.audit_log (table_name, row_pk, action, old_data, new_data, actor, db_role)
  values (
    tg_table_name,
    coalesce(j ->> 'id', j ->> 'key', j ->> 'claim_id', j ->> 'site_id', j ->> 'resource_id', j ->> 'code'),
    tg_op, j_old, j_new,
    (select auth.uid()),
    coalesce(nullif(current_setting('role', true), 'none'), session_user)
  );
  return coalesce(new, old);
end $$;

-- Spans and days are regenerated in bulk and are covered by their run's checksum, so they
-- are not logged row by row. Everything a person writes is.
do $$
declare t text;
begin
  foreach t in array array['pc_conventions', 'pc_locations', 'pc_generation_runs', 'pc_publications', 'pc_editions',
                           'pc_published_values', 'pc_observance_types', 'pc_observance_dates', 'pc_comparisons',
                           'pc_reviews'] loop
    execute format('create trigger audit_row after insert or update or delete on public.%I for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 7. Access rules
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['pc_conventions', 'pc_locations', 'pc_generation_runs', 'pc_spans', 'pc_days',
                           'pc_publications', 'pc_editions', 'pc_published_values', 'pc_observance_types',
                           'pc_observance_dates', 'pc_comparisons', 'pc_reviews'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Calculated reference data: everyone reads it. Editors add conventions and places;
-- researchers write runs, spans and days. Nobody edits a convention.
create policy pc_conventions_read on public.pc_conventions for select to anon, authenticated using (true);
create policy pc_conventions_insert on public.pc_conventions for insert to authenticated
  with check ((select public.has_role('editor')));
grant select on public.pc_conventions to anon, authenticated;
grant insert on public.pc_conventions to authenticated;

create policy pc_locations_read on public.pc_locations for select to anon, authenticated using (true);
create policy pc_locations_write on public.pc_locations for insert to authenticated
  with check ((select public.has_role('editor')));
create policy pc_locations_update on public.pc_locations for update to authenticated
  using ((select public.has_role('editor'))) with check ((select public.has_role('editor')));
grant select on public.pc_locations to anon, authenticated;
grant insert, update (name_en, name_ml, is_default) on public.pc_locations to authenticated;

create policy pc_runs_read on public.pc_generation_runs for select to anon, authenticated using (true);
create policy pc_runs_insert on public.pc_generation_runs for insert to authenticated
  with check ((select public.has_role('researcher')));
create policy pc_runs_delete on public.pc_generation_runs for delete to authenticated
  using ((select public.has_role('editor')) and validation_status = 'unvalidated');
grant select on public.pc_generation_runs to anon, authenticated;
grant insert (id, convention_code, location_code, covers_from, covers_to, library_name, library_version, generator_version,
              generated_at, checksum_sha256, row_count)
  on public.pc_generation_runs to authenticated;
grant delete on public.pc_generation_runs to authenticated;

create policy pc_spans_read on public.pc_spans for select to anon, authenticated using (true);
create policy pc_spans_insert on public.pc_spans for insert to authenticated
  with check ((select public.has_role('researcher')));
grant select on public.pc_spans to anon, authenticated;
grant insert (convention_code, run_id, kind, number, starts_at, ends_at) on public.pc_spans to authenticated;

create policy pc_days_read on public.pc_days for select to anon, authenticated using (true);
create policy pc_days_insert on public.pc_days for insert to authenticated
  with check ((select public.has_role('researcher')));
grant select on public.pc_days to anon, authenticated;
grant insert on public.pc_days to authenticated;

-- Almanacs: the public may see which almanacs exist. Staff add them.
create policy pc_publications_read on public.pc_publications for select to anon, authenticated using (true);
create policy pc_publications_insert on public.pc_publications for insert to authenticated
  with check ((select public.has_role('researcher')));
create policy pc_publications_update on public.pc_publications for update to authenticated
  using ((select public.has_role('researcher'))) with check ((select public.has_role('researcher')));
grant select on public.pc_publications to anon, authenticated;
grant insert (id, name_en, name_ml, publisher, source_id), update (name_en, name_ml, publisher, source_id)
  on public.pc_publications to authenticated;

create policy pc_editions_read on public.pc_editions for select to anon, authenticated using (true);
create policy pc_editions_insert on public.pc_editions for insert to authenticated
  with check ((select public.has_role('researcher')));
create policy pc_editions_update on public.pc_editions for update to authenticated
  using ((select public.has_role('researcher'))) with check ((select public.has_role('researcher')));
grant select on public.pc_editions to anon, authenticated;
grant insert (id, publication_id, edition_label, kollavarsham_year, covers_from, covers_to, reference_place, stated_method,
              copy_held, licence_status, licence_note),
      update (edition_label, kollavarsham_year, covers_from, covers_to, reference_place, stated_method,
              copy_held, licence_status, licence_note)
  on public.pc_editions to authenticated;

-- Printed values and comparisons: staff only. The public role has no right on them at all.
create policy pc_published_values_read on public.pc_published_values for select to authenticated
  using ((select public.is_staff()));
create policy pc_published_values_insert on public.pc_published_values for insert to authenticated
  with check ((select public.is_staff()) and entered_by = (select auth.uid()));
create policy pc_published_values_delete on public.pc_published_values for delete to authenticated
  using ((select public.has_role('editor')));
grant select, insert (edition_id, civil_date, field, value_text, page), delete on public.pc_published_values to authenticated;

create policy pc_comparisons_read on public.pc_comparisons for select to authenticated
  using ((select public.is_staff()));
create policy pc_comparisons_insert on public.pc_comparisons for insert to authenticated
  with check ((select public.is_staff()));
grant select, insert (run_id, edition_id, published_value_id, civil_date, field, difference_minutes, difference_days,
                      status, explanation)
  on public.pc_comparisons to authenticated;

-- Observance types: the public reads those a person has reviewed. Editors write them.
create policy pc_observance_types_read on public.pc_observance_types for select to anon, authenticated
  using (review = 'human_reviewed' or (select public.is_staff()));
create policy pc_observance_types_insert on public.pc_observance_types for insert to authenticated
  with check ((select public.has_role('editor')));
create policy pc_observance_types_update on public.pc_observance_types for update to authenticated
  using ((select public.has_role('editor'))) with check ((select public.has_role('editor')));
grant select on public.pc_observance_types to anon, authenticated;
grant insert, update (name_en, name_ml, explanation_en, explanation_ml, rule_variants, default_rule, festival_id, review)
  on public.pc_observance_types to authenticated;

-- Observance dates: the public reads approved ones. Researchers add and edit pending ones.
create policy pc_observance_dates_read on public.pc_observance_dates for select to anon, authenticated
  using (status = 'approved' or (select public.is_staff()));
create policy pc_observance_dates_insert on public.pc_observance_dates for insert to authenticated
  with check ((select public.has_role('researcher')));
create policy pc_observance_dates_update on public.pc_observance_dates for update to authenticated
  using ((select public.has_role('researcher'))) with check ((select public.has_role('researcher')));
create policy pc_observance_dates_delete on public.pc_observance_dates for delete to authenticated
  using ((select public.has_role('editor')) and status <> 'approved');
grant select on public.pc_observance_dates to anon, authenticated;
grant insert (id, type_code, civil_date, location_code, origin, run_id, edition_id, source_id, rule_variant, festival_id,
              site_festival_id, site_id, conflict_group, note),
      update (civil_date, location_code, rule_variant, festival_id, site_festival_id, site_id, conflict_group, note),
      delete
  on public.pc_observance_dates to authenticated;

-- Reviews: staff read them. A reviewer adds one under their own name. Nobody edits or deletes one.
create policy pc_reviews_read on public.pc_reviews for select to authenticated
  using ((select public.is_staff()));
create policy pc_reviews_insert on public.pc_reviews for insert to authenticated
  with check ((select public.has_role('reviewer')) and decided_by = (select auth.uid()));
grant select, insert (target, target_id, decision, note) on public.pc_reviews to authenticated;
