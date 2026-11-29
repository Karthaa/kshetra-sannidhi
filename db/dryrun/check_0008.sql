-- Access and state checks for 0008_panchangam.sql, run after check_0006_0007.sql on the dry-run database.
-- Expected refusals are part of the result and are labelled "expect:".
\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
\set VERBOSITY terse
\echo
\echo == 0008 ==
\set ed  '00000000-0000-4000-8000-00000000000e'
\set rev '00000000-0000-4000-8000-00000000000b'
\set res '00000000-0000-4000-8000-00000000000c'
\set con '00000000-0000-4000-8000-00000000000d'

-- editor sets up a convention and a place
reset role; select set_config('request.jwt.claim.sub', :'ed', false) is null; set role authenticated;
insert into public.pc_conventions (code, label, library_name, library_version, ayanamsa_at_epoch, ayanamsa_epoch_jd,
  sunrise_altitude_deg, sunrise_definition, month_start_rule, ekadashi_rule, arunodaya_minutes)
values ('KS-Drik-Lahiri-v1', 'Drik, Lahiri, Kerala month rule A', 'astronomy-engine', '2.1.19', 23.245524743, 2435553.5,
  -0.78333, 'upper limb, refraction 31 arcmin, semi-diameter 16 arcmin', 'three-fifths-daytime', 'arunodaya', 96);
insert into public.pc_locations (code, name_en, name_ml, latitude, longitude, is_default)
values ('thrissur', 'Thrissur', 'തൃശ്ശൂർ', 10.5276, 76.2144, true);
select 'P1 editor added convention and place: ' || (select count(*) from public.pc_conventions) || ', ' || (select count(*) from public.pc_locations);
\echo P2 editor tries to edit a convention (expect: permission denied; the trigger refuses it for any other writer)
update public.pc_conventions set ayanamsa_at_epoch = 23.25;
\echo P3 a second default place (expect: duplicate key)
insert into public.pc_locations (code, name_en, latitude, longitude, is_default) values ('kochi', 'Kochi', 9.93, 76.26, true);

-- researcher writes a run, spans, a day and a computed observance date
reset role; select set_config('request.jwt.claim.sub', :'res', false) is null; set role authenticated;
\echo P4 researcher tries to add a convention (expect: row-level security)
insert into public.pc_conventions (code, label, library_name, library_version, ayanamsa_at_epoch, ayanamsa_epoch_jd,
  sunrise_altitude_deg, sunrise_definition, month_start_rule, ekadashi_rule, arunodaya_minutes)
values ('KS-Other', 'x', 'x', '1', 23, 2435553.5, -0.8, 'x', 'sunset', 'sunrise', 96);
insert into public.pc_generation_runs (id, convention_code, location_code, covers_from, covers_to, library_name, library_version,
  generator_version, generated_at, checksum_sha256, row_count)
values ('20000000-0000-4000-8000-000000000001', 'KS-Drik-Lahiri-v1', 'thrissur', '2026-11-01', '2026-11-30', 'astronomy-engine', '2.1.19',
  '0.1.0', now(), repeat('a', 64), 31);
select 'P5 run stored as: ' || validation_status from public.pc_generation_runs;
\echo P6 researcher tries to store a run as already compared (expect: permission denied for the column)
insert into public.pc_generation_runs (convention_code, covers_from, covers_to, library_name, library_version, generator_version,
  generated_at, checksum_sha256, row_count, validation_status)
values ('KS-Drik-Lahiri-v1', '2026-11-01', '2026-11-30', 'astronomy-engine', '2.1.19', '0.1.0', now(), repeat('b', 64), 1, 'compared');
insert into public.pc_spans (convention_code, run_id, kind, number, starts_at, ends_at)
values ('KS-Drik-Lahiri-v1', '20000000-0000-4000-8000-000000000001', 'tithi', 11, '2026-11-20 01:46Z', '2026-11-21 01:02Z');
\echo P7 a nakshatra numbered 28 (expect: check violation)
insert into public.pc_spans (convention_code, run_id, kind, number, starts_at, ends_at)
values ('KS-Drik-Lahiri-v1', '20000000-0000-4000-8000-000000000001', 'nakshatra', 28, '2026-11-20 01:00Z', '2026-11-21 01:00Z');
insert into public.pc_days (convention_code, location_code, civil_date, run_id, ml_year, ml_month, ml_day, sunrise, sunset,
  tithi_at_sunrise, nakshatra_at_sunrise, yoga_at_sunrise, karana_at_sunrise)
values ('KS-Drik-Lahiri-v1', 'thrissur', '2026-11-21', '20000000-0000-4000-8000-000000000001', 1202, 4, 5,
  '2026-11-21 00:53Z', '2026-11-21 12:29Z', 11, 26, 15, 21);
reset role; select set_config('request.jwt.claim.sub', :'ed', false) is null; set role authenticated;
insert into public.pc_observance_types (code, name_en, name_ml, rule_variants, default_rule)
values ('ekadashi', 'Ekadashi', 'ഏകാദശി', '["sunrise","arunodaya","six-nazhika"]', 'arunodaya');
reset role; select set_config('request.jwt.claim.sub', :'res', false) is null; set role authenticated;
insert into public.pc_observance_dates (id, type_code, civil_date, location_code, origin, run_id, rule_variant, conflict_group)
values ('30000000-0000-4000-8000-000000000001', 'ekadashi', '2026-11-21', 'thrissur', 'computed',
        '20000000-0000-4000-8000-000000000001', 'arunodaya', '40000000-0000-4000-8000-000000000001'),
       ('30000000-0000-4000-8000-000000000002', 'ekadashi', '2026-11-20', 'thrissur', 'computed',
        '20000000-0000-4000-8000-000000000001', 'six-nazhika', '40000000-0000-4000-8000-000000000001');
select 'P8 observance dates stored as: ' || string_agg(status::text, ', ') from public.pc_observance_dates;
\echo P9 researcher tries to approve a date directly (expect: permission denied for the column)
update public.pc_observance_dates set status = 'approved' where id = '30000000-0000-4000-8000-000000000001';
\echo P10 a computed date without a run (expect: check violation computed_needs_run)
insert into public.pc_observance_dates (type_code, civil_date, origin) values ('ekadashi', '2026-12-04', 'computed');
\echo P11 researcher tries to record a review (expect: row-level security)
insert into public.pc_reviews (target, target_id, decision, note) values ('observance_date', '30000000-0000-4000-8000-000000000001', 'approved', 'Looks right.');

-- the public before any review
reset role; select set_config('request.jwt.claim.sub', '', false) is null; set role anon;
select 'P12 anon reads days, spans, runs: ' || (select count(*) from public.pc_days) || ', ' || (select count(*) from public.pc_spans) || ', ' || (select count(*) from public.pc_generation_runs);
select 'P13 anon reads pending observance dates: ' || count(*) from public.pc_observance_dates;
select 'P14 anon reads unreviewed observance types: ' || count(*) from public.pc_observance_types;

-- staff almanac values and comparisons
reset role; select set_config('request.jwt.claim.sub', :'res', false) is null; set role authenticated;
insert into public.pc_publications (id, name_en, publisher) values ('50000000-0000-4000-8000-000000000001', 'Rashtriya Panchang', 'Positional Astronomy Centre, IMD');
insert into public.pc_editions (id, publication_id, edition_label, covers_from, covers_to, copy_held, licence_status)
values ('50000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', '2026-27', '2026-03-22', '2027-04-20', true, 'compare_only');
insert into public.pc_published_values (edition_id, civil_date, field, value_text, page)
values ('50000000-0000-4000-8000-000000000002', '2026-11-21', 'tithi_end', 'test value', 'test');
insert into public.pc_comparisons (run_id, edition_id, civil_date, field, difference_minutes, status)
values ('20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002', '2026-11-21', 'tithi_end', 0.4, 'match');
\echo P15 a comparison marked explained with no reason (expect: check violation)
insert into public.pc_comparisons (run_id, edition_id, civil_date, field, status)
values ('20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002', '2026-11-21', 'tithi_end', 'explained');
select 'P16 researcher reads printed values and comparisons: ' || (select count(*) from public.pc_published_values) || ', ' || (select count(*) from public.pc_comparisons);
reset role; select set_config('request.jwt.claim.sub', '', false) is null; set role anon;
select 'P17 anon reads editions: ' || count(*) from public.pc_editions;
\echo P18 anon reads printed values (expect: permission denied)
select count(*) from public.pc_published_values;
\echo P19 anon reads comparisons (expect: permission denied)
select count(*) from public.pc_comparisons;
reset role; select set_config('request.jwt.claim.sub', :'con', false) is null; set role authenticated;
select 'P20 contributor reads printed values and comparisons: ' || (select count(*) from public.pc_published_values) || ', ' || (select count(*) from public.pc_comparisons);

-- reviewer decides
reset role; select set_config('request.jwt.claim.sub', :'rev', false) is null; set role authenticated;
insert into public.pc_reviews (target, target_id, decision, note) values ('observance_date', '30000000-0000-4000-8000-000000000001', 'approved', 'Matches the arunodaya rule; Guruvayur kept 21 Nov in 2026.');
insert into public.pc_reviews (target, target_id, decision, note) values ('generation_run', '20000000-0000-4000-8000-000000000001', 'compared', 'Compared with the Rashtriya Panchang 2026-27.');
select 'P21 after review: date ' || (select status from public.pc_observance_dates where id = '30000000-0000-4000-8000-000000000001')
    || ' by the reviewer ' || (select reviewed_by = :'rev' from public.pc_observance_dates where id = '30000000-0000-4000-8000-000000000001')
    || ', run ' || (select validation_status from public.pc_generation_runs);
\echo P22 a review with a decision that does not fit (expect: check violation)
insert into public.pc_reviews (target, target_id, decision, note) values ('generation_run', '20000000-0000-4000-8000-000000000001', 'approved', 'Not a run state.');
\echo P23 a review naming someone else (expect: permission denied for the column)
insert into public.pc_reviews (target, target_id, decision, note, decided_by) values ('observance_date', '30000000-0000-4000-8000-000000000002', 'approved', 'Someone else.', :'ed');
\echo P24 reviewer tries to edit a review (expect: permission denied)
update public.pc_reviews set note = 'changed afterwards';

reset role; select set_config('request.jwt.claim.sub', :'res', false) is null; set role authenticated;
\echo P25 researcher moves an approved date to another day (expect: a reviewed observance date cannot be changed)
update public.pc_observance_dates set civil_date = '2026-11-22' where id = '30000000-0000-4000-8000-000000000001';

-- writers who bypass the API (an import from the SQL editor)
reset role; select set_config('request.jwt.claim.sub', '', false) is null;
\echo P25b the SQL editor edits a convention (expect: a convention is never edited)
update public.pc_conventions set ayanamsa_at_epoch = 23.25;
\echo P26 an import that arrives approved (expect: an observance date starts as pending)
insert into public.pc_observance_dates (type_code, civil_date, origin, run_id, status)
values ('ekadashi', '2026-12-04', 'computed', '20000000-0000-4000-8000-000000000001', 'approved');
\echo P27 an import that approves without a review (expect: changes only by recording a review)
update public.pc_observance_dates set status = 'approved' where id = '30000000-0000-4000-8000-000000000002';
\echo P28 a review written in the SQL editor naming a researcher (expect: only a reviewer can record)
insert into public.pc_reviews (target, target_id, decision, note, decided_by) values ('observance_date', '30000000-0000-4000-8000-000000000002', 'approved', 'From the SQL editor.', :'res');

reset role; select set_config('request.jwt.claim.sub', '', false) is null; set role anon;
select 'P29 anon reads approved observance dates: ' || string_agg(civil_date::text || ' ' || rule_variant, ', ') from public.pc_observance_dates;
reset role; select set_config('request.jwt.claim.sub', '', false) is null;
select 'P30 log rows: ' || string_agg(table_name || ' ' || n, ', ' order by table_name) from (select table_name, count(*) n from public.audit_log where table_name like 'pc\_%' group by 1) x;
select 'P31 log rows with no row label: ' || count(*) from public.audit_log where row_pk is null and table_name like 'pc\_%';
select 'P32 no calendar table refers to claims: ' || (count(*) = 0) from information_schema.columns where table_schema = 'public' and table_name like 'pc\_%' and column_name like '%claim%';
select 'P33 every calendar table has row level security: ' || bool_and(relrowsecurity) || ' (' || count(*) || ' tables)' from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relname like 'pc\_%';
