-- Read-only check to run on staging after 0009 is applied. It ends by raising an exception
-- that carries its results, so nothing it does is kept.
do $$
declare r jsonb;
begin
  r := jsonb_build_object(
    'marker', 'KSCHECK0009',
    'new_tables', (select count(*) from pg_tables where schemaname = 'public'
                    and tablename in ('admin_areas', 'festival_occurrences', 'visiting_hours', 'visitor_facts')),
    'rls_on', (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
                where n.nspname = 'public' and c.relrowsecurity
                  and c.relname in ('admin_areas', 'festival_occurrences', 'visiting_hours', 'visitor_facts')),
    'views', (select count(*) from pg_views where schemaname = 'public' and viewname in ('review_due', 'record_coverage')),
    'anon_can_read_review_due', has_table_privilege('anon', 'public.review_due', 'select'),
    'anon_can_insert_occurrences', has_table_privilege('anon', 'public.festival_occurrences', 'insert'),
    'sites', (select count(*) from public.sacred_sites),
    'claims', (select count(*) from public.claims),
    'sources', (select count(*) from public.sources),
    'site_festivals', (select count(*) from public.site_festivals),
    'site_locations_shrine', (select count(*) from public.site_locations where point_kind = 'shrine'),
    'site_locations', (select count(*) from public.site_locations),
    'sources_reuse_unknown', (select count(*) from public.sources where commercial_reuse = 'unknown'),
    'occurrences', (select count(*) from public.festival_occurrences),
    'pc_days', (select count(*) from public.pc_days)
  );
  raise exception '%', r::text;
end $$;
