\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
\set VERBOSITY terse

-- ---------------------------------------------------------------- people and records
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@example.test'),
  ('00000000-0000-4000-8000-00000000000e', 'editor@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'reviewer@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'researcher@example.test'),
  ('00000000-0000-4000-8000-00000000000d', 'contributor@example.test');
update public.profiles set role = 'admin'      where id = '00000000-0000-4000-8000-00000000000a';
update public.profiles set role = 'editor'     where id = '00000000-0000-4000-8000-00000000000e';
update public.profiles set role = 'reviewer'   where id = '00000000-0000-4000-8000-00000000000b';
update public.profiles set role = 'researcher' where id = '00000000-0000-4000-8000-00000000000c';
select 'profiles made by the trigger: ' || string_agg(role::text, ', ' order by role) from public.profiles;

update public.app_settings set value = '"source_supported"' where key = 'public_min_record_status';
insert into public.sacred_sites (id, slug, site_type, district_id, status) values
  ('10000000-0000-4000-8000-000000000001', 'visible-temple', 'temple', (select id from public.districts order by sort_order limit 1), 'source_supported'),
  ('10000000-0000-4000-8000-000000000002', 'hidden-lead',    'temple', (select id from public.districts order by sort_order limit 1), 'candidate');
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;
set role anon;
select 'anon sees sites: ' || string_agg(slug, ', ') from public.sacred_sites;
select 'submission stored: ' || (public.submit_contribution(p_topic => 'story', p_message => 'A story told at the temple, with a source to follow.', p_submitter_name => 'Test Sender', p_submitter_email => 'sender@example.test') like 'KS-%');
select 'second submission stored: ' || (public.submit_contribution('other', 'A second message for the queue to hold.') like 'KS-%');
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;


-- ================================================================ 0006: editor's desk
\echo
\echo == 0006 ==
-- reviewer
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000b', false) is null;
set role authenticated;
select 'D1 reviewer reads the queue: ' || count(*) from public.submissions;
update public.submissions set status = 'triaged', moderator_note = 'Looks genuine. Checking the source.' where submitter_email = 'sender@example.test';
select 'D2 reviewer decision stored: ' || status || ', by the reviewer: ' || (handled_by = '00000000-0000-4000-8000-00000000000b') || ', time stamped: ' || (handled_at is not null) from public.submissions where submitter_email = 'sender@example.test';
\echo D3 reviewer tries to rewrite the message a sender wrote (expect: permission denied)
update public.submissions set message = 'Rewritten by the moderator, which must not be possible.' where submitter_email = 'sender@example.test';
\echo D4 reviewer tries to name someone else as the moderator (expect: permission denied)
update public.submissions set handled_by = '00000000-0000-4000-8000-00000000000a' where submitter_email = 'sender@example.test';
\echo D5 reviewer tries to change the reference number (expect: permission denied)
update public.submissions set reference = 'KS-AAAAA-AAAAA' where submitter_email = 'sender@example.test';
\echo D6 a note over 2000 characters (expect: check violation)
update public.submissions set moderator_note = repeat('x', 2001) where submitter_email = 'sender@example.test';
-- contributor
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000d', false) is null;
set role authenticated;
select 'D7 contributor reads the queue: ' || count(*) from public.submissions;
with u as (update public.submissions set status = 'accepted' returning 1) select 'D8 contributor rows changed: ' || count(*) from u;
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;

reset role;
select set_config('request.jwt.claim.sub', '', false) is null;
set role anon;
\echo D9 the public tries to read and change the queue (expect: permission denied twice)
select count(*) from public.submissions;
update public.submissions set status = 'accepted';
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;

select 'D10 message unchanged: ' || (message = 'A story told at the temple, with a source to follow.') from public.submissions where submitter_email = 'sender@example.test';
select 'D11 log rows for the decision: ' || count(*) || ', holding a name or email: ' || count(*) filter (where old_data ?| array['submitter_name','submitter_email'] or new_data ?| array['submitter_name','submitter_email']) || ', actor is the reviewer: ' || bool_and(actor = '00000000-0000-4000-8000-00000000000b') from public.audit_log where table_name = 'submissions' and action = 'UPDATE';

-- ================================================================ 0007: resources
\echo
\echo == 0007 ==
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;
set role anon;
\echo R1 the public tries to add a resource (expect: permission denied)
insert into public.external_resources (kind, url, title) values ('article', 'https://example.test/a', 'Public insert');
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;


-- researcher adds three resources, pending
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000c', false) is null;
set role authenticated;
insert into public.external_resources (kind, url, provider, provider_ref, title, title_language, creator_name, nature, topics, language_codes, embed_allowed)
values ('video', 'https://www.youtube.com/watch?v=AAAAAAAAAAA', 'youtube', 'AAAAAAAAAAA', 'Test documentary', 'en', 'Test Channel', 'documentary', array['history','architecture'], array['ml'], true);
insert into public.external_resources (kind, url, title) values ('article', 'https://example.test/no-credit', 'Article with no named author');
insert into public.external_resources (kind, url, title, creator_name) values ('photograph', 'https://example.test/hidden', 'Photograph of the hidden lead', 'Test Archive');
insert into public.external_resources (kind, url, title, creator_name, sensitivity) values ('video', 'https://example.test/restricted', 'Restricted ritual', 'Test Maker', 'restricted');
select id as r1 from public.external_resources where url = 'https://www.youtube.com/watch?v=AAAAAAAAAAA' \gset
select id as r2 from public.external_resources where url = 'https://example.test/no-credit' \gset
select id as r3 from public.external_resources where url = 'https://example.test/hidden' \gset
select id as r4 from public.external_resources where url = 'https://example.test/restricted' \gset
select 'R2 researcher added: ' || count(*) || ', all pending: ' || bool_and(review_state = 'pending') || ', created_by set: ' || bool_and(created_by = '00000000-0000-4000-8000-00000000000c') from public.external_resources;
\echo R3 researcher tries to add a resource already approved (expect: permission denied)
insert into public.external_resources (kind, url, title, review_state) values ('article', 'https://example.test/pre-approved', 'Arrives approved', 'approved');
\echo R4 same address in capitals (expect: duplicate key)
insert into public.external_resources (kind, url, title) values ('article', 'HTTPS://EXAMPLE.TEST/no-credit', 'Duplicate address');
\echo R5 same video id under another address (expect: duplicate key)
insert into public.external_resources (kind, url, provider, provider_ref, title) values ('video', 'https://youtu.be/AAAAAAAAAAA', 'youtube', 'AAAAAAAAAAA', 'Duplicate video');
\echo R6 a YouTube resource without a video id (expect: check violation)
insert into public.external_resources (kind, url, provider, title) values ('video', 'https://www.youtube.com/watch?v=BBBBBBBBBBB', 'youtube', 'No id');
\echo R7 a topic outside the list, a date without its precision (expect: check violation twice)
insert into public.external_resources (kind, url, title, topics) values ('article', 'https://example.test/t', 'Bad topic', array['gossip']);
insert into public.external_resources (kind, url, title, published_on) values ('article', 'https://example.test/d', 'Date without precision', '2020-01-01');
insert into public.site_resources (site_id, resource_id) values
  ('10000000-0000-4000-8000-000000000001', :'r1'),
  ('10000000-0000-4000-8000-000000000001', :'r2'),
  ('10000000-0000-4000-8000-000000000002', :'r3'),
  ('10000000-0000-4000-8000-000000000001', :'r4');
insert into public.resource_notes (resource_id, claims_to_check, content_seen, sensitivity_note, found_by) values
  (:'r1', 'The description says the temple is 2,000 years old.', 'title_and_description', 'Dry-run note: shows a private shrine.', 'dry-run researcher');
select 'R8 links: ' || (select count(*) from public.site_resources) || ', notes: ' || (select count(*) from public.resource_notes);
\echo R9 researcher tries to decide (expect: row-level security)
insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor) values (:'r1', 'approved', 'A researcher may not decide.', true);
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;


reset role;
select set_config('request.jwt.claim.sub', '', false) is null;
set role anon;
select 'R10 public sees resources while all are pending: ' || count(*) from public.external_resources;
select 'R10b public sees links: ' || count(*) from public.site_resources;
\echo R11 the public tries to read notes and decisions (expect: permission denied twice)
select count(*) from public.resource_notes;
select count(*) from public.resource_decisions;
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;


-- editor decides
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000e', false) is null;
set role authenticated;
\echo R12 approval without the editor having seen it (expect: check violation)
insert into public.resource_decisions (resource_id, decision, reason) values (:'r1', 'approved', 'Approving without watching.');
\echo R13 a decision with no real reason (expect: check violation)
insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor) values (:'r1', 'approved', '  ', true);
\echo R14 a decision in the name of someone else (expect: permission denied)
insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor, decided_by) values (:'r1', 'approved', 'Signed with another name.', true, '00000000-0000-4000-8000-00000000000a');
\echo R15 editor changes the state directly, without a decision (expect: permission denied)
update public.external_resources set review_state = 'approved' where id = :'r1';
insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor) values (:'r1', 'approved', 'Watched in full. A sourced documentary by the stated maker.', true);
select 'R16 after the decision: ' || review_state || ', by the editor: ' || (reviewed_by = '00000000-0000-4000-8000-00000000000e') || ', time stamped: ' || (reviewed_at is not null) from public.external_resources where id = :'r1';
\echo R17 approving a resource that credits nobody (expect: check violation, and no decision kept)
insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor) values (:'r2', 'approved', 'Read in full.', true);
select 'R17b state: ' || review_state || ', decisions kept: ' || (select count(*) from public.resource_decisions d where d.resource_id = r.id) from public.external_resources r where id = :'r2';
\echo R18 approving a restricted resource (expect: check violation)
insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor) values (:'r4', 'approved', 'Watched in full.', true);
insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor) values (:'r3', 'approved', 'Seen. A catalogued archive photograph.', true);
insert into public.resource_decisions (resource_id, decision, reason) values (:'r2', 'rejected', 'No author or publisher can be identified.');
insert into public.resource_decisions (resource_id, decision, reason) values (:'r4', 'on_hold', 'Shows a restricted ritual. Waiting for the temple''s permission.');
select 'R19 states: ' || string_agg(title || ' = ' || review_state, '; ' order by title) from public.external_resources;
\echo R20 editor tries to edit or delete a decision (expect: permission denied twice)
update public.resource_decisions set reason = 'Changed afterwards.';
delete from public.resource_decisions;
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;


reset role;
select set_config('request.jwt.claim.sub', '', false) is null;
set role anon;
select 'R21 public sees: ' || coalesce(string_agg(title, '; ' order by title), '(nothing)') from public.external_resources;
select 'R21b public sees links: ' || count(*) from public.site_resources;
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;

-- contributor: signed in, not staff
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000d', false) is null;
set role authenticated;
select 'R22 signed-in non-staff sees resources: ' || coalesce(string_agg(title, '; ' order by title), '(nothing)') || ', notes: ' || (select count(*) from public.resource_notes) || ', decisions: ' || (select count(*) from public.resource_decisions) from public.external_resources;
-- researcher after approval
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000c', false) is null;
set role authenticated;
with u as (update public.external_resources set title = 'Renamed by a researcher' where id = :'r1' returning 1) select 'R23 researcher rows changed on an approved resource: ' || count(*) from u;
with u as (update public.external_resources set title = 'Article, title corrected' where id = :'r2' returning 1) select 'R24 researcher rows changed on a rejected resource: ' || count(*) from u;
with u as (delete from public.external_resources where id = :'r2' returning 1) select 'R25 researcher rows deleted: ' || count(*) from u;
with u as (delete from public.site_resources where resource_id = :'r1' returning 1) select 'R26 researcher links removed from an approved resource: ' || count(*) from u;
select 'R27 researcher reads notes: ' || count(*) || ', decisions: ' || (select count(*) from public.resource_decisions) from public.resource_notes;
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;


-- privileged session (an import run from the SQL editor)
\echo R28 an import tries to add a resource already approved (expect: refused by the trigger)
insert into public.external_resources (kind, url, title, creator_name, review_state, reviewed_by, reviewed_at) values ('article', 'https://example.test/import-approved', 'Imported as approved', 'Importer', 'approved', '00000000-0000-4000-8000-00000000000e', now());
\echo R29 an import tries to flip a pending resource to approved (expect: refused by the trigger)
insert into public.external_resources (id, kind, url, title, creator_name) values ('20000000-0000-4000-8000-000000000005', 'article', 'https://example.test/import-pending', 'Imported as pending', 'Importer');
update public.external_resources set review_state = 'approved', reviewed_by = '00000000-0000-4000-8000-00000000000e', reviewed_at = now() where id = '20000000-0000-4000-8000-000000000005';
\echo R30 an import tries to record a decision (expect: decided_by is null)
insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor) values ('20000000-0000-4000-8000-000000000005', 'approved', 'An import cannot decide.', true);
select 'R31 imported row: ' || review_state from public.external_resources where id = '20000000-0000-4000-8000-000000000005';

-- editor sends an approved resource back, and the public stops seeing it
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000e', false) is null;
set role authenticated;
insert into public.resource_decisions (resource_id, decision, reason) values (:'r1', 'on_hold', 'The maker has taken the video down. Holding until it returns.');
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;

reset role;
select set_config('request.jwt.claim.sub', '', false) is null;
set role anon;
select 'R32 public sees after the hold: ' || coalesce(string_agg(title, '; ' order by title), '(nothing)') from public.external_resources;
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;

-- admin deletes
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000a', false) is null;
set role authenticated;
with u as (delete from public.external_resources where id = '20000000-0000-4000-8000-000000000005' returning 1) select 'R33 admin rows deleted: ' || count(*) from u;
reset role;
select set_config('request.jwt.claim.sub', '', false) is null;

select 'R34 log rows: ' || string_agg(table_name || ' ' || n, ', ' order by table_name) from (select table_name, count(*) n from public.audit_log where table_name in ('external_resources','site_resources','resource_notes','resource_decisions') group by 1) x;
select 'R35 log rows with no row label: ' || count(*) from public.audit_log where row_pk is null and table_name in ('external_resources','site_resources','resource_notes','resource_decisions');
select 'R36 decisions in order: ' || string_agg(decision::text, ' > ' order by id) from public.resource_decisions where resource_id = :'r1';
select 'R37 nothing links a claim to a resource: ' || (count(*) = 0) from information_schema.columns where table_schema = 'public' and table_name in ('external_resources','site_resources','resource_notes','resource_decisions') and column_name like '%claim_id%';
