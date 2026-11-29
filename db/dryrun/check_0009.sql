-- Access and integrity checks for 0009_data_foundation.sql, run after check_0006_0007.sql and check_0008.sql.
-- Expected refusals are part of the result and are labelled "expect:".
\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
\set VERBOSITY terse
\echo
\echo == 0009 ==
\set ed  '00000000-0000-4000-8000-00000000000e'
\set rev '00000000-0000-4000-8000-00000000000b'
\set res '00000000-0000-4000-8000-00000000000c'
\set con '00000000-0000-4000-8000-00000000000d'
\set site '10000000-0000-4000-8000-000000000001'
\set lead '10000000-0000-4000-8000-000000000002'

-- Fixtures written as the database owner: two sources, a festival, two statements.
reset role; select set_config('request.jwt.claim.sub', '', false) is null;
insert into public.sources (id, code, title, url, category, reliability, was_fetched) values
  ('50000000-0000-4000-8000-000000000001', 'KS-SRC-9001', 'Temple notice board page', 'https://example.test/notice', 'official_temple', 'high', true),
  ('50000000-0000-4000-8000-000000000002', 'KS-SRC-9002', 'Newspaper festival report', 'https://example.test/news', 'news_media', 'medium', true);
insert into public.site_festivals (id, site_id, name_en, ml_month) values
  ('60000000-0000-4000-8000-000000000001', :'site', 'Utsavam', 8),
  ('60000000-0000-4000-8000-000000000002', :'lead', 'Hidden festival', 8);
insert into public.claims (id, site_id, claim_type, statement, status) values
  ('70000000-0000-4000-8000-000000000001', :'site', 'visitor_info', 'The temple opens at 4 am and closes at 12 noon, then 5 pm to 8 pm.', 'single_source'),
  ('70000000-0000-4000-8000-000000000002', :'site', 'visitor_info', 'A note that is still unverified and must stay hidden.', 'unverified');
insert into public.claim_evidence (claim_id, source_id, summary, accessed_on) values
  ('70000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 'Timings board', current_date - 400);

-- researcher
reset role; select set_config('request.jwt.claim.sub', :'res', false) is null; set role authenticated;
insert into public.festival_occurrences (id, site_festival_id, site_id, year, starts_on, ends_on, status, basis, source_id)
values ('80000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', :'site', 2027, '2027-03-10', '2027-03-19',
        'source_documented', 'published_source', '50000000-0000-4000-8000-000000000002');
select 'F1 researcher stored a documented occurrence: ' || status from public.festival_occurrences where id = '80000000-0000-4000-8000-000000000001';
\echo F2 an estimate from last year stored as documented (expect: check violation estimate_is_only_expected)
insert into public.festival_occurrences (site_festival_id, site_id, year, starts_on, status, basis, source_id)
values ('60000000-0000-4000-8000-000000000001', :'site', 2028, '2028-03-01', 'source_documented', 'estimated_from_previous_year', '50000000-0000-4000-8000-000000000002');
insert into public.festival_occurrences (id, site_festival_id, site_id, year, starts_on, status, basis)
values ('80000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000001', :'site', 2028, '2028-03-01', 'expected', 'estimated_from_previous_year');
select 'F3 estimate stored as: ' || status from public.festival_occurrences where id = '80000000-0000-4000-8000-000000000002';
\echo F4 researcher marks dates confirmed by the authority (expect: only reviewers)
update public.festival_occurrences set status = 'authority_confirmed', basis = 'announced_by_authority',
  source_id = '50000000-0000-4000-8000-000000000001' where id = '80000000-0000-4000-8000-000000000001';
\echo F5 researcher sets the reviewer columns directly (expect: permission denied)
update public.festival_occurrences set reviewed_by = :'res' where id = '80000000-0000-4000-8000-000000000001';
\echo F6 site_id that is not the festival''s site (expect: site_id must be the site of the festival)
insert into public.festival_occurrences (site_festival_id, site_id, year, date_text, status, basis)
values ('60000000-0000-4000-8000-000000000002', :'site', 2027, 'Kumbham', 'awaiting_verification', 'published_source');
\echo F7 end before start (expect: check violation occurrence_dates_in_order)
insert into public.festival_occurrences (site_festival_id, site_id, year, starts_on, ends_on, status, basis)
values ('60000000-0000-4000-8000-000000000001', :'site', 2029, '2029-03-10', '2029-03-01', 'awaiting_verification', 'published_source');
insert into public.festival_occurrences (id, site_festival_id, site_id, year, date_text, status, basis)
values ('80000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000001', :'site', 2030, 'Kumbham, dates not announced', 'awaiting_verification', 'published_source');

-- reviewer confirms with a news source, then with the temple's own notice
reset role; select set_config('request.jwt.claim.sub', :'rev', false) is null; set role authenticated;
\echo F8 reviewer confirms using a news report (expect: authority confirmation needs a temple, Devaswom or government source)
update public.festival_occurrences set status = 'authority_confirmed', basis = 'announced_by_authority'
 where id = '80000000-0000-4000-8000-000000000001';
update public.festival_occurrences set status = 'authority_confirmed', basis = 'announced_by_authority',
  source_id = '50000000-0000-4000-8000-000000000001', announced_on = '2027-01-15' where id = '80000000-0000-4000-8000-000000000001';
select 'F9 confirmed by the reviewer: ' || status || ', reviewer stamped: ' || (reviewed_by = :'rev') || ', time stamped: ' || (reviewed_at is not null)
  from public.festival_occurrences where id = '80000000-0000-4000-8000-000000000001';

-- visiting hours and facts
reset role; select set_config('request.jwt.claim.sub', :'res', false) is null; set role authenticated;
insert into public.visiting_hours (site_id, claim_id, session, opens_at, closes_at, weekdays)
values (:'site', '70000000-0000-4000-8000-000000000001', 'morning', '04:00', '12:00', null),
       (:'site', '70000000-0000-4000-8000-000000000001', 'evening', '17:00', '20:00', null);
insert into public.visiting_hours (site_id, claim_id, applies, festival_occurrence_id, session, is_closed, note)
values (:'site', '70000000-0000-4000-8000-000000000002', 'festival', '80000000-0000-4000-8000-000000000001', 'evening', true, 'hidden row');
select 'H1 hours stored: ' || count(*) from public.visiting_hours;
\echo H2 hours without times and not closed (expect: check violation hours_have_times)
insert into public.visiting_hours (site_id, claim_id, session) values (:'site', '70000000-0000-4000-8000-000000000001', 'midday');
\echo H3 hours backed by another site''s statement (expect: the supporting statement must belong to the same site)
insert into public.visiting_hours (site_id, claim_id, session, is_closed) values (:'lead', '70000000-0000-4000-8000-000000000001', 'full_day', true);
\echo H4 weekday 8 (expect: check violation)
insert into public.visiting_hours (site_id, claim_id, session, is_closed, weekdays) values (:'site', '70000000-0000-4000-8000-000000000001', 'full_day', true, '{8}');
insert into public.visitor_facts (site_id, claim_id, topic, value)
values (:'site', '70000000-0000-4000-8000-000000000001', 'dress_code', 'Traditional dress as stated on the notice board');
\echo H5 a visitor fact with no statement (expect: refused by the statement check)
insert into public.visitor_facts (site_id, topic, value) values (:'site', 'parking', 'Available');
\echo H6 an address with no supporting statement (expect: check violation address_needs_statement)
update public.sacred_sites set postal_address = 'Temple Road, Example' where id = :'site';

-- contributor and anonymous visitor
reset role; select set_config('request.jwt.claim.sub', :'con', false) is null; set role authenticated;
\echo V0 researcher changes the dates of a confirmed festival (expect: only reviewers can change confirmed dates)
reset role; select set_config('request.jwt.claim.sub', :'res', false) is null; set role authenticated;
update public.festival_occurrences set starts_on = '2027-03-12' where id = '80000000-0000-4000-8000-000000000001';
reset role; select set_config('request.jwt.claim.sub', :'con', false) is null; set role authenticated;
\echo V1 contributor adds an occurrence (expect: row-level security)
insert into public.festival_occurrences (site_festival_id, site_id, year, date_text, status, basis)
values ('60000000-0000-4000-8000-000000000001', :'site', 2031, 'Kumbham', 'awaiting_verification', 'published_source');
\echo V2 contributor changes a confirmed date (no row is visible to change, so nothing happens)
update public.festival_occurrences set starts_on = '2027-03-11' where id = '80000000-0000-4000-8000-000000000001';
reset role; select set_config('request.jwt.claim.sub', '', false) is null; set role anon;
select 'V3 anon sees occurrences: ' || string_agg(status::text, ', ' order by status) from public.festival_occurrences;
select 'V4 anon sees hours: ' || count(*) || ', facts: ' || (select count(*) from public.visitor_facts) from public.visiting_hours;
\echo V5 anon reads the staff views (expect: permission denied)
select 'V5 anon sees the staff views: ' || (select count(*) from public.review_due) || ', ' || (select count(*) from public.record_coverage);
\echo V6 anon writes an occurrence (expect: permission denied)
insert into public.festival_occurrences (site_festival_id, site_id, year, date_text, status, basis)
values ('60000000-0000-4000-8000-000000000001', :'site', 2031, 'x', 'expected', 'published_source');
\echo V7 anon adds a taluk (expect: permission denied)
insert into public.admin_areas (kind, district_id, name_en, source_id) values ('taluk', 1, 'Example', '50000000-0000-4000-8000-000000000001');

-- staff views
reset role; select set_config('request.jwt.claim.sub', :'res', false) is null; set role authenticated;
select 'R1 review_due for staff: ' || string_agg(item_kind || ' (' || reason || ')', '; ' order by item_kind, reason) from public.review_due;
select 'R2 coverage of the visible record: ml name ' || has_malayalam_name || ', hours ' || has_hours || ', statements ' || statements
  from public.record_coverage where site_id = :'site';
reset role;
select 'R3 change log rows for the new tables: ' || count(*) from public.audit_log
 where table_name in ('festival_occurrences', 'visiting_hours', 'visitor_facts');
