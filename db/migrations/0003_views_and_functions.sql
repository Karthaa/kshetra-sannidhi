-- Kshetra Sannidhi: read models, search, coverage and data-quality checks.
-- Views use security_invoker so row level security of the caller always applies.

create view public.site_cards with (security_invoker = true) as
select
  s.id, s.slug, s.site_type, s.status, s.origin, s.locality, s.locality_local, s.known_gaps,
  s.created_at, s.updated_at,
  d.slug        as district_slug,
  d.name_en     as district_name_en,
  d.name_local  as district_name_local,
  d.sort_order  as district_sort,
  n_en.name     as name_en,
  n_ml.name     as name_ml,
  o.slug        as managing_org_slug,
  o.name_en     as managing_org_name_en,
  o.name_local  as managing_org_name_local,
  pd.deity_slug, pd.deity_name_en, pd.deity_name_local, pd.deity_local_name,
  l.lat, l.lng, l.accuracy as location_accuracy,
  m.url as image_url, m.author as image_author, m.licence as image_licence,
  m.licence_url as image_licence_url, m.source_page_url as image_source_page_url,
  t_en.body as summary_en,
  t_ml.body as summary_ml,
  coalesce(cc.claim_count, 0)  as claim_count,
  coalesce(cc.source_count, 0) as source_count
from public.sacred_sites s
join public.districts d on d.id = s.district_id
left join public.site_names n_en on n_en.site_id = s.id and n_en.language_code = 'en' and n_en.kind = 'primary'
left join public.site_names n_ml on n_ml.site_id = s.id and n_ml.language_code = 'ml' and n_ml.kind = 'primary'
left join public.organizations o on o.id = s.managing_org_id
left join lateral (
  select de.slug as deity_slug, de.name_en as deity_name_en, de.name_local as deity_name_local,
         sd.local_name as deity_local_name
  from public.site_deities sd
  join public.deities de on de.id = sd.deity_id
  where sd.site_id = s.id and sd.role = 'presiding'
  order by sd.created_at, de.name_en
  limit 1
) pd on true
left join public.site_locations l on l.site_id = s.id and l.is_primary
left join public.media_assets m on m.site_id = s.id and m.is_primary
left join public.site_texts t_en on t_en.site_id = s.id and t_en.language_code = 'en' and t_en.kind = 'summary'
left join public.site_texts t_ml on t_ml.site_id = s.id and t_ml.language_code = 'ml' and t_ml.kind = 'summary'
left join lateral (
  select count(distinct c.id) as claim_count, count(distinct e.source_id) as source_count
  from public.claims c
  left join public.claim_evidence e on e.claim_id = c.id
  where c.site_id = s.id
) cc on true;

comment on view public.site_cards is 'One row per visible site with the fields a listing card needs.';
grant select on public.site_cards to anon, authenticated;

-- Search and filter. Runs with the caller''s rights, so it can only return visible sites.
create or replace function public.search_sites(
  q          text    default null,
  p_district text    default null,
  p_type     text    default null,
  p_deity    text    default null,
  p_limit    integer default 24,
  p_offset   integer default 0
) returns setof public.site_cards
language sql stable security invoker set search_path = '' as $$
  with needle as (select nullif(btrim(lower(coalesce(q, ''))), '') as v)
  select sc.*
  from public.site_cards sc cross join needle
  where (p_district is null or sc.district_slug = p_district)
    and (p_type is null or sc.site_type = p_type)
    and (p_deity is null or exists (
          select 1 from public.site_deities sd
          join public.deities de on de.id = sd.deity_id
          where sd.site_id = sc.id and de.slug = p_deity))
    and (needle.v is null
         or exists (select 1 from public.site_names n
                    where n.site_id = sc.id
                      and (strpos(lower(n.name), needle.v) > 0
                           or extensions.word_similarity(needle.v, lower(n.name)) >= 0.5))
         or strpos(lower(coalesce(sc.locality, '')), needle.v) > 0
         or strpos(coalesce(sc.locality_local ->> 'ml', ''), needle.v) > 0
         or strpos(lower(sc.district_name_en), needle.v) > 0
         or strpos(coalesce(sc.district_name_local ->> 'ml', ''), needle.v) > 0
         or strpos(lower(coalesce(sc.deity_name_en, '') || ' ' || coalesce(sc.deity_local_name, '')), needle.v) > 0
         or strpos(coalesce(sc.deity_name_local ->> 'ml', ''), needle.v) > 0)
  order by
    (select max(extensions.word_similarity(needle.v, lower(n.name)))
       from public.site_names n where n.site_id = sc.id and needle.v is not null) desc nulls last,
    sc.district_sort, sc.name_en
  limit least(greatest(coalesce(p_limit, 24), 1), 200)
  offset greatest(coalesce(p_offset, 0), 0)
$$;
grant execute on function public.search_sites(text, text, text, text, integer, integer) to anon, authenticated;

-- Facets for discovery pages (counts respect the caller''s visibility)
create view public.deity_facets with (security_invoker = true) as
select de.id, de.slug, de.name_en, de.name_local, count(distinct sd.site_id) as site_count
from public.deities de
join public.site_deities sd on sd.deity_id = de.id and sd.role = 'presiding'
join public.sacred_sites s on s.id = sd.site_id
group by de.id, de.slug, de.name_en, de.name_local;
grant select on public.deity_facets to anon, authenticated;

create view public.district_facets with (security_invoker = true) as
select d.id, d.slug, d.name_en, d.name_local, d.sort_order, count(s.id) as site_count
from public.districts d
left join public.sacred_sites s on s.district_id = d.id
group by d.id, d.slug, d.name_en, d.name_local, d.sort_order;
grant select on public.district_facets to anon, authenticated;

-- Transparent coverage: counts only, for every pipeline stage, including work not yet public.
create or replace function public.research_coverage()
returns table (
  district_slug text, district_name_en text, district_name_local jsonb, sort_order smallint,
  candidates bigint, in_research bigint, source_supported bigint, human_reviewed bigint,
  published bigint, total bigint
)
language sql stable security definer set search_path = '' as $$
  select d.slug, d.name_en, d.name_local, d.sort_order,
         count(s.id) filter (where s.status = 'candidate'),
         count(s.id) filter (where s.status = 'in_research'),
         count(s.id) filter (where s.status = 'source_supported'),
         count(s.id) filter (where s.status = 'human_reviewed'),
         count(s.id) filter (where s.status = 'published'),
         count(s.id)
  from public.districts d
  left join public.sacred_sites s
         on s.district_id = d.id and s.status <> 'archived' and s.duplicate_of is null
  group by d.slug, d.name_en, d.name_local, d.sort_order
  order by d.sort_order
$$;
comment on function public.research_coverage() is 'Aggregate counts per district and pipeline stage. Exposes numbers only, never unpublished records.';
grant execute on function public.research_coverage() to anon, authenticated;

-- Possible duplicates: similar names in the same district, or positions very close together.
create or replace function public.find_duplicate_candidates(
  p_min_similarity real default 0.55,
  p_max_distance_m double precision default 200
) returns table (
  site_a uuid, slug_a text, name_a text,
  site_b uuid, slug_b text, name_b text,
  same_district boolean, name_similarity real, distance_m double precision
)
language sql stable security invoker set search_path = '' as $$
  with name_pairs as (
    select a.site_id as a_id, b.site_id as b_id,
           max(extensions.similarity(lower(a.name), lower(b.name))) as sim
    from public.site_names a
    join public.site_names b on a.site_id < b.site_id and a.language_code = b.language_code
    join public.sacred_sites sa on sa.id = a.site_id
    join public.sacred_sites sb on sb.id = b.site_id and sb.district_id = sa.district_id
    where extensions.similarity(lower(a.name), lower(b.name)) >= p_min_similarity
    group by a.site_id, b.site_id
  ),
  geo_pairs as (
    select la.site_id as a_id, lb.site_id as b_id,
           min(extensions.st_distance(la.geog, lb.geog)) as dist
    from public.site_locations la
    join public.site_locations lb
      on la.site_id < lb.site_id and extensions.st_dwithin(la.geog, lb.geog, p_max_distance_m)
    group by la.site_id, lb.site_id
  ),
  pairs as (
    select a_id, b_id from name_pairs
    union
    select a_id, b_id from geo_pairs
  )
  select p.a_id, sa.slug,
         (select n.name from public.site_names n where n.site_id = p.a_id order by (n.kind = 'primary') desc, n.language_code limit 1),
         p.b_id, sb.slug,
         (select n.name from public.site_names n where n.site_id = p.b_id order by (n.kind = 'primary') desc, n.language_code limit 1),
         sa.district_id = sb.district_id,
         np.sim, gp.dist
  from pairs p
  join public.sacred_sites sa on sa.id = p.a_id
  join public.sacred_sites sb on sb.id = p.b_id
  left join name_pairs np on np.a_id = p.a_id and np.b_id = p.b_id
  left join geo_pairs gp on gp.a_id = p.a_id and gp.b_id = p.b_id
  where sa.duplicate_of is null and sb.duplicate_of is null
  order by np.sim desc nulls last, gp.dist asc nulls last
$$;
revoke all on function public.find_duplicate_candidates(real, double precision) from public, anon;
grant execute on function public.find_duplicate_candidates(real, double precision) to authenticated;

-- What is still missing on each record (for research queues)
create view public.site_quality with (security_invoker = true) as
select
  s.id, s.slug, s.status, s.district_id,
  not exists (select 1 from public.site_names n where n.site_id = s.id and n.language_code = 'ml') as missing_malayalam_name,
  not exists (select 1 from public.site_names n where n.site_id = s.id and n.language_code = 'en') as missing_english_name,
  not exists (select 1 from public.site_locations l where l.site_id = s.id)                       as missing_location,
  not exists (select 1 from public.site_deities sd where sd.site_id = s.id and sd.role = 'presiding') as missing_presiding_deity,
  not exists (select 1 from public.site_festivals f where f.site_id = s.id)                        as missing_festival,
  s.managing_org_id is null                                                                        as missing_managing_body,
  not exists (select 1 from public.media_assets m where m.site_id = s.id)                          as missing_image,
  not exists (select 1 from public.site_texts t where t.site_id = s.id)                            as missing_summary,
  (select count(*) from public.claims c where c.site_id = s.id)                                    as claim_count,
  (select count(*) from public.claims c where c.site_id = s.id and c.review = 'unreviewed')        as unreviewed_claims,
  cardinality(s.known_gaps)                                                                        as recorded_gaps
from public.sacred_sites s;
grant select on public.site_quality to authenticated;

-- Claims whose status is not backed by the evidence rows attached to them
create view public.claim_integrity_issues with (security_invoker = true) as
with ev as (
  select c.id as claim_id, c.site_id, c.status,
         count(distinct e.source_id) filter (where e.supports) as supporting_sources,
         count(distinct e.source_id) filter (
           where e.supports and src.reliability in ('high', 'medium') and src.use_policy <> 'lead_only'
         ) as accountable_sources
  from public.claims c
  left join public.claim_evidence e on e.claim_id = c.id
  left join public.sources src on src.id = e.source_id
  group by c.id, c.site_id, c.status
)
select claim_id, site_id, status, supporting_sources, accountable_sources,
       case
         when status = 'multi_source' and accountable_sources < 2 then 'multi_source needs two accountable sources'
         when status in ('single_source', 'verified') and accountable_sources < 1 then 'needs at least one accountable source'
         when status in ('traditional_account', 'disputed', 'outdated') and supporting_sources < 1 then 'public claim has no evidence'
       end as issue
from ev
where (status = 'multi_source' and accountable_sources < 2)
   or (status in ('single_source', 'verified') and accountable_sources < 1)
   or (status in ('traditional_account', 'disputed', 'outdated') and supporting_sources < 1);
grant select on public.claim_integrity_issues to authenticated;
