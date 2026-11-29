-- research_import_merge.sql
-- The fixed second half of the research import. scripts/build_research_import.py writes the
-- first half: the state the research files describe, loaded into temporary tables named
-- pg_temp._i_*. This half compares that state with the database and changes only what differs.
--
-- What it never does:
--   * delete a record, a source, an outside resource, or a link between a resource and a record;
--   * change anything on a record that a signed-in person has worked on (see "Who has worked
--     on what" below), or a resource an editor has decided on, described or touched;
--   * set a status that belongs to people. The temporary tables accept only the statuses the
--     research pipeline may use, and a resource's state columns are never written here.
--
-- Run twice in a row, the second run changes nothing.
-- Every name is written with its schema, because the staging deploy function runs with an
-- empty search path. There is no "begin" or "commit": the caller's transaction is the unit,
-- so the import is applied completely or not at all.

-- One row per step. is_change is false for the counts that only report what was left alone.
create temp table pg_temp._log (step text primary key, n bigint not null, is_change boolean not null default true) on commit drop;

create temp table pg_temp._before on commit drop as
select (select count(*) from public.sacred_sites)        as sites,
       (select count(*) from public.claims)              as claims,
       (select count(*) from public.claim_evidence)      as evidence,
       (select count(*) from public.sources)             as sources,
       (select count(*) from public.external_resources)  as resources,
       (select count(*) from public.site_resources)      as links;

analyze pg_temp._i_sources;
analyze pg_temp._i_sites;
analyze pg_temp._i_names;
analyze pg_temp._i_claims;
analyze pg_temp._i_evidence;
analyze pg_temp._i_translations;
analyze pg_temp._i_resources;

-- ---------------------------------------------------------------------------
-- 1. Sources
-- ---------------------------------------------------------------------------
-- A source in the files is the stored source with the same id or, failing that, the same
-- address. The second case covers a source that a person registered by hand.
create temp table pg_temp._src (import_id uuid primary key, actual_id uuid not null, existed boolean not null) on commit drop;
insert into pg_temp._src (import_id, actual_id, existed)
select d.id, coalesce(a.id, b.id, d.id), (a.id is not null or b.id is not null)
  from pg_temp._i_sources d
  left join public.sources a on a.id = d.id
  left join lateral (select s.id from public.sources s
                      where a.id is null and d.url is not null and lower(s.url) = lower(d.url)
                      limit 1) b on true;

do $ks$
declare bad text;
begin
  select string_agg(x.actual_id::text, ', ') into bad
    from (select actual_id from pg_temp._src group by actual_id having count(*) > 1) x;
  if bad is not null then
    raise exception 'research import stopped: two sources in the files match one stored source (%)', bad;
  end if;
  select string_agg(d.code, ', ') into bad
    from pg_temp._i_sources d
    join pg_temp._src m on m.import_id = d.id
    join public.sources s on s.code = d.code
   where s.id <> m.actual_id;
  if bad is not null then
    raise exception 'research import stopped: source codes already used by other stored sources (%)', bad;
  end if;
end $ks$;

with x as (
  insert into public.sources (id, code, title, publisher, url, bibliographic_reference, language_codes, category,
                              reliability, reliability_reason, use_policy, usage_restrictions, coverage, accessed_on,
                              was_fetched, lists_temples, temple_list_note, research_notes, origin, is_public)
  select d.id, d.code, d.title, d.publisher, d.url, d.bibliographic_reference, d.language_codes, d.category,
         d.reliability::public.source_reliability, d.reliability_reason, d.use_policy::public.source_use_policy,
         d.usage_restrictions, d.coverage, d.accessed_on, d.was_fetched, d.lists_temples, d.temple_list_note,
         d.research_notes, 'ai_assisted', d.was_fetched
    from pg_temp._i_sources d
    join pg_temp._src m on m.import_id = d.id
   where not m.existed
  returning 1)
insert into pg_temp._log select 'sources added', count(*) from x;

-- A stored source is brought up to date only if the import made it and no person has changed it.
with x as (
  update public.sources s
     set title = d.title, publisher = d.publisher, bibliographic_reference = d.bibliographic_reference,
         language_codes = d.language_codes, category = d.category,
         reliability = d.reliability::public.source_reliability, reliability_reason = d.reliability_reason,
         use_policy = d.use_policy::public.source_use_policy, usage_restrictions = d.usage_restrictions,
         coverage = d.coverage, accessed_on = d.accessed_on, was_fetched = d.was_fetched,
         lists_temples = d.lists_temples, temple_list_note = d.temple_list_note,
         research_notes = d.research_notes, is_public = d.was_fetched
    from pg_temp._i_sources d
    join pg_temp._src m on m.import_id = d.id
   where m.existed and s.id = m.actual_id and s.origin = 'ai_assisted'
     and not exists (select 1 from public.audit_log a
                      where a.table_name = 'sources' and a.row_pk = s.id::text and a.actor is not null)
     and (s.title, s.publisher, s.bibliographic_reference, s.language_codes, s.category, s.reliability,
          s.reliability_reason, s.use_policy, s.usage_restrictions, s.coverage, s.accessed_on, s.was_fetched,
          s.lists_temples, s.temple_list_note, s.research_notes, s.is_public)
         is distinct from
         (d.title, d.publisher, d.bibliographic_reference, d.language_codes, d.category,
          d.reliability::public.source_reliability, d.reliability_reason, d.use_policy::public.source_use_policy,
          d.usage_restrictions, d.coverage, d.accessed_on, d.was_fetched, d.lists_temples, d.temple_list_note,
          d.research_notes, d.was_fetched)
  returning 1)
insert into pg_temp._log select 'sources brought up to date', count(*) from x;

-- From here on the loaded tables point at the stored source, whichever id it has.
update pg_temp._i_sites t set org_source_id = m.actual_id from pg_temp._src m
 where t.org_source_id = m.import_id and m.actual_id <> m.import_id;
update pg_temp._i_sites t set discovered_in_source_id = m.actual_id from pg_temp._src m
 where t.discovered_in_source_id = m.import_id and m.actual_id <> m.import_id;
update pg_temp._i_names t set source_id = m.actual_id from pg_temp._src m
 where t.source_id = m.import_id and m.actual_id <> m.import_id;
update pg_temp._i_locations t set source_id = m.actual_id from pg_temp._src m
 where t.source_id = m.import_id and m.actual_id <> m.import_id;
update pg_temp._i_site_deities t set source_id = m.actual_id from pg_temp._src m
 where t.source_id = m.import_id and m.actual_id <> m.import_id;
update pg_temp._i_festivals t set source_id = m.actual_id from pg_temp._src m
 where t.source_id = m.import_id and m.actual_id <> m.import_id;
update pg_temp._i_occurrences t set source_id = m.actual_id from pg_temp._src m
 where t.source_id = m.import_id and m.actual_id <> m.import_id;
update pg_temp._i_evidence t set source_id = m.actual_id from pg_temp._src m
 where t.source_id = m.import_id and m.actual_id <> m.import_id;
update pg_temp._i_media t set source_id = m.actual_id from pg_temp._src m
 where t.source_id = m.import_id and m.actual_id <> m.import_id;
update pg_temp._i_resources t set source_id = m.actual_id from pg_temp._src m
 where t.source_id = m.import_id and m.actual_id <> m.import_id;

-- ---------------------------------------------------------------------------
-- 2. Shared vocabulary: managing bodies and deities. Added when missing, never changed.
-- ---------------------------------------------------------------------------
with x as (
  insert into public.organizations (id, slug, name_en, kind)
  select d.id, d.slug, d.name_en, d.kind from pg_temp._i_orgs d
   where not exists (select 1 from public.organizations o where o.slug = d.slug)
  returning 1)
insert into pg_temp._log select 'managing bodies added', count(*) from x;

with x as (
  insert into public.deities (id, slug, name_en, name_local)
  select d.id, d.slug, d.name_en, d.name_local from pg_temp._i_deities d
   where not exists (select 1 from public.deities g where g.slug = d.slug)
  returning 1)
insert into pg_temp._log select 'deity names added', count(*) from x;

-- ---------------------------------------------------------------------------
-- 3. Who has worked on what
-- ---------------------------------------------------------------------------
do $ks$
declare bad text;
begin
  select string_agg(d.slug, ', ') into bad
    from pg_temp._i_sites d join public.sacred_sites s on s.slug = d.slug and s.id <> d.id;
  if bad is not null then
    raise exception 'research import stopped: these slugs already belong to other records (%)', bad;
  end if;
  select string_agg(d.slug, ', ') into bad
    from pg_temp._i_sites d where not exists (select 1 from public.districts x where x.name_en = d.district);
  if bad is not null then
    raise exception 'research import stopped: unknown district for (%)', bad;
  end if;
  select string_agg(d.slug, ', ') into bad
    from pg_temp._i_sites d
   where d.org_slug is not null and not exists (select 1 from public.organizations o where o.slug = d.org_slug);
  if bad is not null then
    raise exception 'research import stopped: managing body not found for (%)', bad;
  end if;
  select string_agg(distinct d.deity_slug, ', ') into bad
    from pg_temp._i_site_deities d where not exists (select 1 from public.deities g where g.slug = d.deity_slug);
  if bad is not null then
    raise exception 'research import stopped: deity names not found (%)', bad;
  end if;
end $ks$;

-- A record is left alone if a person reviewed or published it, or if the change log shows a
-- signed-in person changing the record or anything that hangs from it. The SQL editor has no
-- signed-in person, so earlier imports do not count.
create temp table pg_temp._frozen (site_id uuid primary key) on commit drop;
insert into pg_temp._frozen (site_id)
select s.id from public.sacred_sites s
 where s.status in ('human_reviewed', 'published', 'archived')
    or s.reviewed_by is not null or s.published_by is not null
    or exists (select 1 from public.verification_reviews v where v.site_id = s.id)
    or exists (select 1 from public.verification_reviews v join public.claims c on c.id = v.claim_id
                where c.site_id = s.id)
    or exists (select 1 from public.claims c
                where c.site_id = s.id
                  and (c.status = 'verified' or c.reviewed_by is not null or c.review = 'human_reviewed'))
union
select a.row_pk::uuid from public.audit_log a
 where a.actor is not null and a.table_name = 'sacred_sites' and a.row_pk is not null
union
select (coalesce(a.new_data, a.old_data) ->> 'site_id')::uuid from public.audit_log a
 where a.actor is not null
   and a.table_name in ('site_names', 'site_locations', 'site_deities', 'site_festivals', 'site_practices',
                        'site_texts', 'media_assets', 'claims')
   and coalesce(a.new_data, a.old_data) ->> 'site_id' is not null
union
select c.site_id from public.audit_log a
  join public.claims c on c.id = (coalesce(a.new_data, a.old_data) ->> 'claim_id')::uuid
 where a.actor is not null
   and a.table_name in ('claim_evidence', 'claim_translations', 'claim_relations')
   and coalesce(a.new_data, a.old_data) ->> 'claim_id' is not null;

-- The records this import may change: the ones it made itself, minus the ones above.
create temp table pg_temp._scope (site_id uuid primary key, is_new boolean not null) on commit drop;
insert into pg_temp._scope (site_id, is_new)
select d.id, false
  from pg_temp._i_sites d join public.sacred_sites s on s.id = d.id
 where s.origin = 'ai_assisted' and s.origin_detail like 'research-import%'
   and not exists (select 1 from pg_temp._frozen f where f.site_id = s.id);

create temp table pg_temp._left_alone on commit drop as
select d.id as site_id, s.slug
  from pg_temp._i_sites d join public.sacred_sites s on s.id = d.id
 where not exists (select 1 from pg_temp._scope c where c.site_id = d.id);
insert into pg_temp._log select 'records left alone (a person has worked on them)', count(*), false from pg_temp._left_alone;

-- ---------------------------------------------------------------------------
-- 4. Records
-- ---------------------------------------------------------------------------
with x as (
  insert into public.sacred_sites (id, slug, site_type, district_id, locality, managing_org_id, managing_org_source_id,
                                   status, sensitivity, origin, origin_detail, discovered_in_source_id, discovery_note,
                                   known_gaps)
  select d.id, d.slug, d.site_type, (select x.id from public.districts x where x.name_en = d.district), d.locality,
         (select o.id from public.organizations o where o.slug = d.org_slug), d.org_source_id,
         d.status::public.record_status,
         (case when d.site_type = 'family_temple' then 'restricted' else 'public' end)::public.sensitivity_level,
         'ai_assisted', d.origin_detail, d.discovered_in_source_id, d.discovery_note, d.known_gaps
    from pg_temp._i_sites d
   where not exists (select 1 from public.sacred_sites s where s.id = d.id)
  returning id),
y as (insert into pg_temp._scope (site_id, is_new) select x.id, true from x returning 1)
insert into pg_temp._log select 'records added', count(*) from y;

with x as (
  update public.sacred_sites s
     set slug = d.slug, site_type = d.site_type, district_id = x.id, locality = d.locality,
         managing_org_id = o.id, managing_org_source_id = d.org_source_id,
         status = d.status::public.record_status,
         sensitivity = case when d.site_type = 'family_temple' then 'restricted'::public.sensitivity_level
                            else s.sensitivity end,
         origin_detail = d.origin_detail, discovered_in_source_id = d.discovered_in_source_id,
         discovery_note = d.discovery_note, known_gaps = d.known_gaps
    from pg_temp._i_sites d
    join pg_temp._scope c on c.site_id = d.id and not c.is_new
    join public.districts x on x.name_en = d.district
    left join public.organizations o on o.slug = d.org_slug
   where s.id = d.id
     and ((s.slug, s.site_type, s.district_id, s.locality, s.managing_org_id, s.managing_org_source_id, s.status,
           s.origin_detail, s.discovered_in_source_id, s.discovery_note, s.known_gaps)
          is distinct from
          (d.slug, d.site_type, x.id, d.locality, o.id, d.org_source_id, d.status::public.record_status,
           d.origin_detail, d.discovered_in_source_id, d.discovery_note, d.known_gaps)
          or (d.site_type = 'family_temple' and s.sensitivity <> 'restricted'))
  returning 1)
insert into pg_temp._log select 'records changed', count(*) from x;

-- Research notes are for staff and are not in the change log. So the import replaces a note
-- only when the stored text is one it wrote itself (it knows the fingerprints of those).
with x as (
  insert into public.site_research (site_id, research_notes, last_researched_on)
  select d.id, d.research_notes, d.last_researched_on
    from pg_temp._i_sites d join pg_temp._scope c on c.site_id = d.id
   where d.research_notes is not null
     and not exists (select 1 from public.site_research r where r.site_id = d.id)
  returning 1)
insert into pg_temp._log select 'research notes added', count(*) from x;

with x as (
  update public.site_research r
     set research_notes = d.research_notes, last_researched_on = d.last_researched_on
    from pg_temp._i_sites d join pg_temp._scope c on c.site_id = d.id
   where r.site_id = d.id and d.research_notes is not null
     and (r.research_notes is null or md5(r.research_notes) = any (d.notes_known))
     and (r.research_notes, r.last_researched_on) is distinct from (d.research_notes, d.last_researched_on)
  returning 1)
insert into pg_temp._log select 'research notes changed', count(*) from x;

insert into pg_temp._log
select 'research notes left alone (a person rewrote them)', count(*), false
  from public.site_research r
  join pg_temp._i_sites d on d.id = r.site_id
  join pg_temp._scope c on c.site_id = d.id
 where d.research_notes is not null and r.research_notes is not null
   and r.research_notes is distinct from d.research_notes
   and not (md5(r.research_notes) = any (d.notes_known));

-- ---------------------------------------------------------------------------
-- 5. Names. One main name per language: the old main name steps down before a new one steps up.
-- ---------------------------------------------------------------------------
with x as (
  delete from public.site_names n using pg_temp._scope c
   where n.site_id = c.site_id and not c.is_new
     and not exists (select 1 from pg_temp._i_names d
                      where d.site_id = n.site_id and d.language_code = n.language_code and d.name = n.name)
  returning 1)
insert into pg_temp._log select 'names removed', count(*) from x;

with x as (
  update public.site_names n
     set kind = d.kind::public.name_kind, script = d.script, as_found_in_source = d.as_found, source_id = d.source_id
    from pg_temp._i_names d join pg_temp._scope c on c.site_id = d.site_id
   where n.site_id = d.site_id and n.language_code = d.language_code and n.name = d.name
     and n.kind = 'primary' and d.kind <> 'primary'
  returning 1)
insert into pg_temp._log select 'names changed (no longer the main name)', count(*) from x;

with x as (
  update public.site_names n
     set kind = d.kind::public.name_kind, script = d.script, as_found_in_source = d.as_found, source_id = d.source_id
    from pg_temp._i_names d join pg_temp._scope c on c.site_id = d.site_id
   where n.site_id = d.site_id and n.language_code = d.language_code and n.name = d.name
     and (n.kind, n.script, n.as_found_in_source, n.source_id)
         is distinct from (d.kind::public.name_kind, d.script, d.as_found, d.source_id)
  returning 1)
insert into pg_temp._log select 'names changed', count(*) from x;

with x as (
  insert into public.site_names (site_id, language_code, script, name, kind, origin, as_found_in_source, source_id)
  select d.site_id, d.language_code, d.script, d.name, d.kind::public.name_kind, 'original', d.as_found, d.source_id
    from pg_temp._i_names d join pg_temp._scope c on c.site_id = d.site_id
   where not exists (select 1 from public.site_names n
                      where n.site_id = d.site_id and n.language_code = d.language_code and n.name = d.name)
  returning 1)
insert into pg_temp._log select 'names added', count(*) from x;

-- ---------------------------------------------------------------------------
-- 6. Position (the one marked as the record's main position)
-- ---------------------------------------------------------------------------
with x as (
  delete from public.site_locations l using pg_temp._scope c
   where l.site_id = c.site_id and not c.is_new and l.is_primary
     and not exists (select 1 from pg_temp._i_locations d where d.site_id = l.site_id)
  returning 1)
insert into pg_temp._log select 'positions removed', count(*) from x;

with x as (
  update public.site_locations l
     set lat = d.lat, lng = d.lng, accuracy = d.accuracy::public.location_accuracy, method = d.method,
         source_id = d.source_id
    from pg_temp._i_locations d join pg_temp._scope c on c.site_id = d.site_id
   where l.site_id = d.site_id and l.is_primary
     and (l.lat, l.lng, l.accuracy, l.method, l.source_id)
         is distinct from (d.lat, d.lng, d.accuracy::public.location_accuracy, d.method, d.source_id)
  returning 1)
insert into pg_temp._log select 'positions changed', count(*) from x;

with x as (
  insert into public.site_locations (site_id, lat, lng, accuracy, method, is_primary, source_id)
  select d.site_id, d.lat, d.lng, d.accuracy::public.location_accuracy, d.method, true, d.source_id
    from pg_temp._i_locations d join pg_temp._scope c on c.site_id = d.site_id
   where not exists (select 1 from public.site_locations l where l.site_id = d.site_id and l.is_primary)
  returning 1)
insert into pg_temp._log select 'positions added', count(*) from x;

-- ---------------------------------------------------------------------------
-- 7. Deities of a record
-- ---------------------------------------------------------------------------
with x as (
  delete from public.site_deities sd using pg_temp._scope c
   where sd.site_id = c.site_id and not c.is_new
     and not exists (select 1 from pg_temp._i_site_deities d join public.deities g on g.slug = d.deity_slug
                      where d.site_id = sd.site_id and g.id = sd.deity_id and d.role = sd.role)
  returning 1)
insert into pg_temp._log select 'deity entries removed', count(*) from x;

with x as (
  update public.site_deities sd
     set local_name = d.local_name, local_name_local = d.local_name_local, source_id = d.source_id, note = d.note
    from pg_temp._i_site_deities d
    join public.deities g on g.slug = d.deity_slug
    join pg_temp._scope c on c.site_id = d.site_id
   where sd.site_id = d.site_id and sd.deity_id = g.id and sd.role = d.role
     and (sd.local_name, sd.local_name_local, sd.source_id, sd.note)
         is distinct from (d.local_name, d.local_name_local, d.source_id, d.note)
  returning 1)
insert into pg_temp._log select 'deity entries changed', count(*) from x;

with x as (
  insert into public.site_deities (site_id, deity_id, role, local_name, local_name_local, source_id, note)
  select d.site_id, g.id, d.role, d.local_name, d.local_name_local, d.source_id, d.note
    from pg_temp._i_site_deities d
    join public.deities g on g.slug = d.deity_slug
    join pg_temp._scope c on c.site_id = d.site_id
   where not exists (select 1 from public.site_deities sd
                      where sd.site_id = d.site_id and sd.deity_id = g.id and sd.role = d.role)
  returning 1)
insert into pg_temp._log select 'deity entries added', count(*) from x;

-- ---------------------------------------------------------------------------
-- 8. Festivals of a record
-- ---------------------------------------------------------------------------
with x as (
  delete from public.site_festivals f using pg_temp._scope c
   where f.site_id = c.site_id and not c.is_new
     and not exists (select 1 from pg_temp._i_festivals d where d.id = f.id)
  returning 1)
insert into pg_temp._log select 'festivals removed', count(*) from x;

with x as (
  update public.site_festivals f
     set name_en = d.name_en, name_local = d.name_local, timing_text = d.timing_text, ml_month = d.ml_month,
         source_id = d.source_id
    from pg_temp._i_festivals d join pg_temp._scope c on c.site_id = d.site_id
   where f.id = d.id and f.site_id = d.site_id
     and (f.name_en, f.name_local, f.timing_text, f.ml_month, f.source_id)
         is distinct from (d.name_en, d.name_local, d.timing_text, d.ml_month, d.source_id)
  returning 1)
insert into pg_temp._log select 'festivals changed', count(*) from x;

with x as (
  insert into public.site_festivals (id, site_id, name_en, name_local, timing_text, ml_month, source_id)
  select d.id, d.site_id, d.name_en, d.name_local, d.timing_text, d.ml_month, d.source_id
    from pg_temp._i_festivals d join pg_temp._scope c on c.site_id = d.site_id
   where not exists (select 1 from public.site_festivals f where f.id = d.id)
  returning 1)
insert into pg_temp._log select 'festivals added', count(*) from x;

-- ---------------------------------------------------------------------------
-- 8b. Festival dates for a year (festival_occurrences)
-- Only added to or brought up to date, never deleted. A date a person has touched, reviewed or
-- confirmed is left alone, and the import never writes "confirmed by the authority".
-- ---------------------------------------------------------------------------
with x as (
  update public.festival_occurrences o
     set starts_on = d.starts_on, ends_on = d.ends_on, date_text = d.date_text,
         status = d.status::public.occurrence_status, basis = d.basis::public.occurrence_basis,
         source_id = d.source_id, status_note = d.status_note, last_checked_on = d.last_checked_on
    from pg_temp._i_occurrences d join pg_temp._scope c on c.site_id = d.site_id
   where o.id = d.id and o.site_id = d.site_id
     and o.created_by is null and o.reviewed_by is null and o.status <> 'authority_confirmed'
     and not exists (select 1 from public.audit_log a
                      where a.table_name = 'festival_occurrences' and a.row_pk = o.id::text and a.actor is not null)
     and (o.starts_on, o.ends_on, o.date_text, o.status::text, o.basis::text, o.source_id, o.status_note, o.last_checked_on)
         is distinct from (d.starts_on, d.ends_on, d.date_text, d.status, d.basis, d.source_id, d.status_note, d.last_checked_on)
  returning 1)
insert into pg_temp._log select 'festival dates changed', count(*) from x;

with x as (
  insert into public.festival_occurrences (id, site_festival_id, site_id, year, starts_on, ends_on, date_text, status, basis,
                                           source_id, status_note, last_checked_on, created_by)
  select d.id, d.site_festival_id, d.site_id, d.year, d.starts_on, d.ends_on, d.date_text,
         d.status::public.occurrence_status, d.basis::public.occurrence_basis, d.source_id, d.status_note, d.last_checked_on, null
    from pg_temp._i_occurrences d join pg_temp._scope c on c.site_id = d.site_id
   where exists (select 1 from public.site_festivals f where f.id = d.site_festival_id and f.site_id = d.site_id)
     and not exists (select 1 from public.festival_occurrences o where o.id = d.id)
  on conflict do nothing
  returning 1)
insert into pg_temp._log select 'festival dates added', count(*) from x;

insert into pg_temp._log (step, n, is_change)
select 'festival dates left alone (a person changed them, or the record is held)', count(*), false
  from pg_temp._i_occurrences d
 where not exists (select 1 from public.festival_occurrences o
                    where o.id = d.id and o.starts_on is not distinct from d.starts_on
                      and o.date_text is not distinct from d.date_text and o.status::text = d.status);

-- ---------------------------------------------------------------------------
-- 9. Statements
-- ---------------------------------------------------------------------------
-- A statement the files no longer contain is removed, unless a reader's message refers to it.
with x as (
  delete from public.claims k using pg_temp._scope c
   where k.site_id = c.site_id and not c.is_new
     and k.origin = 'ai_assisted' and k.origin_detail like 'research-import%'
     and not exists (select 1 from pg_temp._i_claims d where d.id = k.id)
     and not exists (select 1 from public.submissions s where s.claim_id = k.id)
  returning 1)
insert into pg_temp._log select 'statements removed', count(*) from x;

insert into pg_temp._log
select 'statements kept only because a reader''s message refers to them', count(*), false
  from public.claims k join pg_temp._scope c on c.site_id = k.site_id and not c.is_new
 where k.origin = 'ai_assisted' and k.origin_detail like 'research-import%'
   and not exists (select 1 from pg_temp._i_claims d where d.id = k.id);

with x as (
  update public.claims k
     set claim_type = d.claim_type, statement = d.statement, status = d.status::public.claim_status,
         conflict_note = d.conflict_note, origin_detail = d.origin_detail, sort_order = d.sort_order
    from pg_temp._i_claims d join pg_temp._scope c on c.site_id = d.site_id
   where k.id = d.id and k.site_id = d.site_id and k.origin = 'ai_assisted'
     and (k.claim_type, k.statement, k.status, k.conflict_note, k.origin_detail, k.sort_order)
         is distinct from
         (d.claim_type, d.statement, d.status::public.claim_status, d.conflict_note, d.origin_detail, d.sort_order)
  returning 1)
insert into pg_temp._log select 'statements changed', count(*) from x;

with x as (
  insert into public.claims (id, site_id, claim_type, statement, language_code, status, conflict_note, origin,
                             origin_detail, sort_order)
  select d.id, d.site_id, d.claim_type, d.statement, 'en', d.status::public.claim_status, d.conflict_note,
         'ai_assisted', d.origin_detail, d.sort_order
    from pg_temp._i_claims d join pg_temp._scope c on c.site_id = d.site_id
   where not exists (select 1 from public.claims k where k.id = d.id)
  returning 1)
insert into pg_temp._log select 'statements added', count(*) from x;

-- Malayalam machine translations of statements.
with x as (
  delete from public.claim_translations t using public.claims k, pg_temp._scope c
   where t.claim_id = k.id and k.site_id = c.site_id and not c.is_new
     and t.language_code = 'ml' and t.origin = 'machine_translation' and t.review = 'unreviewed'
     and exists (select 1 from pg_temp._i_claims dc where dc.id = k.id)
     and not exists (select 1 from pg_temp._i_translations d where d.claim_id = t.claim_id)
  returning 1)
insert into pg_temp._log select 'machine translations removed', count(*) from x;

with x as (
  update public.claim_translations t
     set statement = d.statement, translated_by = 'ai-research-agent'
    from pg_temp._i_translations d
    join public.claims k on k.id = d.claim_id
    join pg_temp._scope c on c.site_id = k.site_id
   where t.claim_id = d.claim_id and t.language_code = 'ml'
     and t.origin = 'machine_translation' and t.review = 'unreviewed'
     and (t.statement, t.translated_by) is distinct from (d.statement, 'ai-research-agent'::text)
  returning 1)
insert into pg_temp._log select 'machine translations changed', count(*) from x;

with x as (
  insert into public.claim_translations (claim_id, language_code, statement, origin, translated_by)
  select d.claim_id, 'ml', d.statement, 'machine_translation', 'ai-research-agent'
    from pg_temp._i_translations d
    join public.claims k on k.id = d.claim_id
    join pg_temp._scope c on c.site_id = k.site_id
   where not exists (select 1 from public.claim_translations t
                      where t.claim_id = d.claim_id and t.language_code = 'ml')
  returning 1)
insert into pg_temp._log select 'machine translations added', count(*) from x;

-- Evidence: which source supports (or contradicts) which statement.
with x as (
  delete from public.claim_evidence e using public.claims k, pg_temp._scope c
   where e.claim_id = k.id and k.site_id = c.site_id and not c.is_new
     and exists (select 1 from pg_temp._i_claims dc where dc.id = k.id)
     and not exists (select 1 from pg_temp._i_evidence d
                      where d.claim_id = e.claim_id and d.source_id = e.source_id
                        and coalesce(d.locator, '') = coalesce(e.locator, ''))
  returning 1)
insert into pg_temp._log select 'evidence removed', count(*) from x;

with x as (
  update public.claim_evidence e
     set summary = d.summary, supports = d.supports, quote = d.quote, quote_language = d.quote_language,
         accessed_on = d.accessed_on
    from pg_temp._i_evidence d
    join public.claims k on k.id = d.claim_id
    join pg_temp._scope c on c.site_id = k.site_id
   where e.claim_id = d.claim_id and e.source_id = d.source_id
     and coalesce(e.locator, '') = coalesce(d.locator, '')
     and (e.summary, e.supports, e.quote, e.quote_language, e.accessed_on)
         is distinct from (d.summary, d.supports, d.quote, d.quote_language, d.accessed_on)
  returning 1)
insert into pg_temp._log select 'evidence changed', count(*) from x;

with x as (
  insert into public.claim_evidence (claim_id, source_id, locator, summary, supports, quote, quote_language, accessed_on)
  select d.claim_id, d.source_id, d.locator, d.summary, d.supports, d.quote, d.quote_language, d.accessed_on
    from pg_temp._i_evidence d
    join public.claims k on k.id = d.claim_id
    join pg_temp._scope c on c.site_id = k.site_id
   where not exists (select 1 from public.claim_evidence e
                      where e.claim_id = d.claim_id and e.source_id = d.source_id
                        and coalesce(e.locator, '') = coalesce(d.locator, ''))
  returning 1)
insert into pg_temp._log select 'evidence added', count(*) from x;

-- ---------------------------------------------------------------------------
-- 10. Summaries and the main photograph
-- ---------------------------------------------------------------------------
with x as (
  delete from public.site_texts t using pg_temp._scope c
   where t.site_id = c.site_id and not c.is_new and t.kind = 'summary'
     and t.content_origin = 'ai_assisted' and t.review = 'unreviewed'
     and not exists (select 1 from pg_temp._i_texts d
                      where d.site_id = t.site_id and d.language_code = t.language_code)
  returning 1)
insert into pg_temp._log select 'summaries removed', count(*) from x;

with x as (
  update public.site_texts t
     set body = d.body, text_origin = d.text_origin::public.translation_origin
    from pg_temp._i_texts d join pg_temp._scope c on c.site_id = d.site_id
   where t.site_id = d.site_id and t.language_code = d.language_code and t.kind = 'summary'
     and t.content_origin = 'ai_assisted' and t.review = 'unreviewed'
     and (t.body, t.text_origin) is distinct from (d.body, d.text_origin::public.translation_origin)
  returning 1)
insert into pg_temp._log select 'summaries changed', count(*) from x;

with x as (
  insert into public.site_texts (site_id, language_code, kind, body, text_origin, content_origin)
  select d.site_id, d.language_code, 'summary', d.body, d.text_origin::public.translation_origin, 'ai_assisted'
    from pg_temp._i_texts d join pg_temp._scope c on c.site_id = d.site_id
   where not exists (select 1 from public.site_texts t
                      where t.site_id = d.site_id and t.language_code = d.language_code and t.kind = 'summary')
  returning 1)
insert into pg_temp._log select 'summaries added', count(*) from x;

-- The main photograph is touched only while it still waits for an editor (moderation pending).
with x as (
  delete from public.media_assets m using pg_temp._scope c
   where m.site_id = c.site_id and not c.is_new and m.is_primary and m.moderation = 'pending'
     and not exists (select 1 from pg_temp._i_media d where d.site_id = m.site_id)
  returning 1)
insert into pg_temp._log select 'photographs removed', count(*) from x;

with x as (
  update public.media_assets m
     set url = d.url, source_page_url = d.source_page_url, author = d.author, licence = d.licence,
         licence_url = d.licence_url, alt_text = d.alt_text, source_id = d.source_id
    from pg_temp._i_media d join pg_temp._scope c on c.site_id = d.site_id
   where m.site_id = d.site_id and m.is_primary and m.moderation = 'pending'
     and (m.url, m.source_page_url, m.author, m.licence, m.licence_url, m.alt_text, m.source_id)
         is distinct from (d.url, d.source_page_url, d.author, d.licence, d.licence_url, d.alt_text, d.source_id)
  returning 1)
insert into pg_temp._log select 'photographs changed', count(*) from x;

with x as (
  insert into public.media_assets (site_id, url, source_page_url, author, licence, licence_url, alt_text, is_primary, source_id)
  select d.site_id, d.url, d.source_page_url, d.author, d.licence, d.licence_url, d.alt_text, true, d.source_id
    from pg_temp._i_media d join pg_temp._scope c on c.site_id = d.site_id
   where not exists (select 1 from public.media_assets m where m.site_id = d.site_id and m.is_primary)
  returning 1)
insert into pg_temp._log select 'photographs added', count(*) from x;

-- ---------------------------------------------------------------------------
-- 11. Outside resources ("Explore further"). Every one arrives pending and stays invisible
--     to the public until an editor records a decision. Nothing here is ever deleted.
-- ---------------------------------------------------------------------------
-- A resource in the files is the stored resource with the same id, the same address, or the
-- same provider and provider id.
create temp table pg_temp._res (import_id uuid primary key, actual_id uuid, state text not null) on commit drop;
insert into pg_temp._res (import_id, actual_id, state)
select d.id, coalesce(a.id, b.id, p.id),
       case
         when coalesce(a.id, b.id, p.id) is not null then 'stored'
         when exists (select 1 from public.audit_log l
                       where l.table_name = 'external_resources' and l.action = 'DELETE' and l.actor is not null
                         and (l.old_data ->> 'id' = d.id::text
                              or lower(l.old_data ->> 'url') = lower(d.url)
                              or (d.provider_ref is not null and l.old_data ->> 'provider' = d.provider
                                  and l.old_data ->> 'provider_ref' = d.provider_ref)))
           then 'removed by a person'
         else 'new'
       end
  from pg_temp._i_resources d
  left join public.external_resources a on a.id = d.id
  left join public.external_resources b on a.id is null and lower(b.url) = lower(d.url)
  left join public.external_resources p on a.id is null and b.id is null and d.provider_ref is not null
                                        and p.provider = d.provider and p.provider_ref = d.provider_ref;

do $ks$
declare bad text;
begin
  select string_agg(x.actual_id::text, ', ') into bad
    from (select actual_id from pg_temp._res where actual_id is not null group by actual_id having count(*) > 1) x;
  if bad is not null then
    raise exception 'research import stopped: two resources in the files match one stored resource (%)', bad;
  end if;
end $ks$;

-- "ours": the import made it, it still waits in the queue, and no person has touched it.
update pg_temp._res m
   set state = case
                 when r.origin = 'ai_assisted' and r.review_state = 'pending' and r.reviewed_by is null
                      and not exists (select 1 from public.resource_decisions x where x.resource_id = r.id)
                      and not exists (select 1 from public.audit_log l
                                       where l.actor is not null and l.row_pk = r.id::text
                                         and l.table_name in ('external_resources', 'resource_notes'))
                   then 'ours'
                 else 'handled by a person'
               end
  from public.external_resources r
 where m.state = 'stored' and r.id = m.actual_id;

with x as (
  insert into public.external_resources (id, kind, url, provider, provider_ref, title, title_language, creator_name,
                                         creator_url, publisher_name, publisher_type, published_on, published_precision,
                                         language_codes, duration_seconds, nature, topics, embed_allowed, licence,
                                         sensitivity, source_id, origin, checked_on)
  select d.id, d.kind, d.url, d.provider, d.provider_ref, d.title, d.title_language, d.creator_name, d.creator_url,
         d.publisher_name, d.publisher_type, d.published_on, d.published_precision, d.language_codes,
         d.duration_seconds, d.nature, d.topics, d.embed_allowed, d.licence,
         d.sensitivity::public.sensitivity_level, d.source_id, 'ai_assisted', d.checked_on
    from pg_temp._i_resources d join pg_temp._res m on m.import_id = d.id
   where m.state = 'new'
  returning id),
y as (update pg_temp._res m set actual_id = x.id, state = 'added now' from x where m.import_id = x.id returning 1)
insert into pg_temp._log select 'resources added (all pending)', count(*) from y;

-- A restriction is only ever added by the import, never lifted.
with x as (
  update public.external_resources r
     set kind = d.kind, url = d.url, provider = d.provider, provider_ref = d.provider_ref, title = d.title,
         title_language = d.title_language, creator_name = d.creator_name, creator_url = d.creator_url,
         publisher_name = d.publisher_name, publisher_type = d.publisher_type, published_on = d.published_on,
         published_precision = d.published_precision, language_codes = d.language_codes,
         duration_seconds = d.duration_seconds, nature = d.nature, topics = d.topics,
         embed_allowed = d.embed_allowed, licence = d.licence,
         sensitivity = case when d.sensitivity = 'restricted' then 'restricted'::public.sensitivity_level
                            else r.sensitivity end,
         source_id = d.source_id, checked_on = d.checked_on
    from pg_temp._i_resources d join pg_temp._res m on m.import_id = d.id
   where m.state = 'ours' and r.id = m.actual_id
     and ((r.kind, r.url, r.provider, r.provider_ref, r.title, r.title_language, r.creator_name, r.creator_url,
           r.publisher_name, r.publisher_type, r.published_on, r.published_precision, r.language_codes,
           r.duration_seconds, r.nature, r.topics, r.embed_allowed, r.licence, r.source_id, r.checked_on)
          is distinct from
          (d.kind, d.url, d.provider, d.provider_ref, d.title, d.title_language, d.creator_name, d.creator_url,
           d.publisher_name, d.publisher_type, d.published_on, d.published_precision, d.language_codes,
           d.duration_seconds, d.nature, d.topics, d.embed_allowed, d.licence, d.source_id, d.checked_on)
          or (d.sensitivity = 'restricted' and r.sensitivity <> 'restricted'))
  returning 1)
insert into pg_temp._log select 'resources changed', count(*) from x;

with x as (
  insert into public.resource_notes (resource_id, claims_to_check, content_seen, rights_note, sensitivity_note,
                                     research_notes, found_by)
  select m.actual_id, d.claims_to_check, d.content_seen, d.rights_note, d.sensitivity_note, d.research_notes, d.found_by
    from pg_temp._i_resource_notes d join pg_temp._res m on m.import_id = d.resource_id
   where m.state in ('ours', 'added now')
     and not exists (select 1 from public.resource_notes n where n.resource_id = m.actual_id)
  returning 1)
insert into pg_temp._log select 'resource notes added', count(*) from x;

with x as (
  update public.resource_notes n
     set claims_to_check = d.claims_to_check, content_seen = d.content_seen, rights_note = d.rights_note,
         sensitivity_note = coalesce(d.sensitivity_note, n.sensitivity_note),
         research_notes = d.research_notes, found_by = d.found_by
    from pg_temp._i_resource_notes d join pg_temp._res m on m.import_id = d.resource_id
   where m.state = 'ours' and n.resource_id = m.actual_id
     and (n.claims_to_check, n.content_seen, n.rights_note, n.sensitivity_note, n.research_notes, n.found_by)
         is distinct from
         (d.claims_to_check, d.content_seen, d.rights_note, coalesce(d.sensitivity_note, n.sensitivity_note),
          d.research_notes, d.found_by)
  returning 1)
insert into pg_temp._log select 'resource notes changed', count(*) from x;

-- A link is added only for a resource that still waits in the queue. Linking a resource an
-- editor has already approved to one more record would show it there without a decision.
with x as (
  insert into public.site_resources (site_id, resource_id, relevance, sort_order)
  select d.site_id, m.actual_id, d.relevance, d.sort_order
    from pg_temp._i_site_resources d
    join pg_temp._res m on m.import_id = d.resource_id
    join public.sacred_sites s on s.id = d.site_id
   where m.state in ('ours', 'added now')
     and not exists (select 1 from public.site_resources l
                      where l.site_id = d.site_id and l.resource_id = m.actual_id)
     and not exists (select 1 from public.audit_log a
                      where a.table_name = 'site_resources' and a.action = 'DELETE' and a.actor is not null
                        and a.old_data ->> 'site_id' = d.site_id::text
                        and a.old_data ->> 'resource_id' = m.actual_id::text)
  returning 1)
insert into pg_temp._log select 'resource links added', count(*) from x;

insert into pg_temp._log
select 'resources left alone (an editor has handled or removed them)', count(*), false
  from pg_temp._res m where m.state in ('handled by a person', 'removed by a person');

insert into pg_temp._log
select 'resource links not added (left for an editor)', count(*), false
  from pg_temp._i_site_resources d
  join pg_temp._res m on m.import_id = d.resource_id
 where m.actual_id is null
    or not exists (select 1 from public.site_resources l
                    where l.site_id = d.site_id and l.resource_id = m.actual_id);

-- ---------------------------------------------------------------------------
-- 12. Settings the import maintains, and tidying
-- ---------------------------------------------------------------------------
with x as (
  insert into public.app_settings (key, value, description, is_public)
  select d.key, d.value, d.description, d.is_public from pg_temp._i_settings d
   where not exists (select 1 from public.app_settings s where s.key = d.key)
  returning 1)
insert into pg_temp._log select 'settings added', count(*) from x;

with x as (
  update public.app_settings s
     set value = d.value, description = d.description, is_public = d.is_public
    from pg_temp._i_settings d
   where s.key = d.key
     and (s.value, s.description, s.is_public) is distinct from (d.value, d.description, d.is_public)
     and not exists (select 1 from public.audit_log a
                      where a.table_name = 'app_settings' and a.row_pk = s.key and a.actor is not null)
  returning 1)
insert into pg_temp._log select 'settings changed', count(*) from x;

-- A managing body that an earlier import created and that no record names any more.
with x as (
  delete from public.organizations o
   where substring(o.id::text from 15 for 1) = '5'
     and not exists (select 1 from public.sacred_sites s where s.managing_org_id = o.id)
     and not exists (select 1 from pg_temp._i_orgs d where d.slug = o.slug)
  returning 1)
insert into pg_temp._log select 'unused managing bodies removed', count(*) from x;

-- ---------------------------------------------------------------------------
-- 13. Checks. Any failure here undoes the whole import.
-- ---------------------------------------------------------------------------
do $ks$
declare
  b record;
  missing text;
  n bigint;
begin
  select * into b from pg_temp._before;
  select count(*) into n from public.sacred_sites;
  if n < b.sites then raise exception 'research import undone: records fell from % to %', b.sites, n; end if;
  select count(*) into n from public.sources;
  if n < b.sources then raise exception 'research import undone: sources fell from % to %', b.sources, n; end if;
  select count(*) into n from public.external_resources;
  if n < b.resources then raise exception 'research import undone: resources fell from % to %', b.resources, n; end if;
  select count(*) into n from public.site_resources;
  if n < b.links then raise exception 'research import undone: resource links fell from % to %', b.links, n; end if;

  select string_agg(d.slug, ', ') into missing
    from pg_temp._i_sites d where not exists (select 1 from public.sacred_sites s where s.id = d.id);
  if missing is not null then raise exception 'research import undone: records missing afterwards (%)', missing; end if;

  -- Nothing the import made may carry a status that belongs to people.
  select count(*) into n from public.claims k
   where k.origin = 'ai_assisted' and k.status = 'verified' and k.reviewed_by is null;
  if n > 0 then raise exception 'research import undone: % statements marked verified without a reviewer', n; end if;
  select count(*) into n from public.external_resources r
    join pg_temp._res m on m.actual_id = r.id
   where m.state = 'added now' and (r.review_state <> 'pending' or r.reviewed_by is not null);
  if n > 0 then raise exception 'research import undone: % new resources are not pending', n; end if;

  -- Every record the import may change now holds exactly the statements the files give it,
  -- apart from any kept because a reader's message refers to them.
  select count(*) into n
    from pg_temp._i_claims d join pg_temp._scope c on c.site_id = d.site_id
   where not exists (select 1 from public.claims k
                      where k.id = d.id and k.statement = d.statement and k.status = d.status::public.claim_status);
  if n > 0 then raise exception 'research import undone: % statements differ from the files afterwards', n; end if;
end $ks$;

-- ---------------------------------------------------------------------------
-- 14. What this run did, kept where staff can read it
-- ---------------------------------------------------------------------------
insert into public.app_settings (key, value, description, is_public)
select 'last_research_import',
       jsonb_build_object(
         'at', now(),
         'before', (select to_jsonb(b) from pg_temp._before b),
         'after', jsonb_build_object(
           'sites', (select count(*) from public.sacred_sites),
           'claims', (select count(*) from public.claims),
           'evidence', (select count(*) from public.claim_evidence),
           'sources', (select count(*) from public.sources),
           'resources', (select count(*) from public.external_resources),
           'links', (select count(*) from public.site_resources),
           'festival_dates', (select count(*) from public.festival_occurrences),
           'records_by_status', (select jsonb_object_agg(x.status, x.n)
                                   from (select s.status::text as status, count(*) as n
                                           from public.sacred_sites s group by s.status) x),
           'statements_by_status', (select jsonb_object_agg(x.status, x.n)
                                      from (select k.status::text as status, count(*) as n
                                              from public.claims k group by k.status) x),
           'resources_by_state', (select coalesce(jsonb_object_agg(x.st, x.n), '{}'::jsonb)
                                    from (select r.review_state::text || '/' || r.sensitivity::text as st, count(*) as n
                                            from public.external_resources r group by 1) x)),
         'changes', (select coalesce(jsonb_object_agg(l.step, l.n), '{}'::jsonb) from pg_temp._log l where l.is_change and l.n <> 0),
         'not_touched', (select coalesce(jsonb_object_agg(l.step, l.n), '{}'::jsonb) from pg_temp._log l where not l.is_change and l.n <> 0),
         'steps_run', (select count(*) from pg_temp._log),
         'left_alone', (select coalesce(jsonb_agg(x.slug), '[]'::jsonb)
                          from (select slug from pg_temp._left_alone order by slug limit 25) x)),
       'What the last research import changed. Written by the import itself.', false
on conflict (key) do update
   set value = excluded.value, description = excluded.description, is_public = false;
