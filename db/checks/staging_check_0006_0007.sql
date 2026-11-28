-- staging_check_0006_0007.sql
-- Repeats the main access checks for 0006 and 0007 on a live database and leaves nothing behind.
--
-- It is one statement. It creates four throwaway users, acts as each of them and as a
-- visitor, collects what happened, and then ALWAYS ends by raising an error that carries
-- the results. Because the statement fails, the database undoes every row it wrote,
-- including the throwaway users. Run it in the SQL editor and read the "error".
--
-- A result of "refused: ..." is a refusal by the database, and most of them are expected.
do $check$
declare
  r jsonb := '{}'::jsonb;
  u_rev uuid := gen_random_uuid();  -- a reviewer
  u_res uuid := gen_random_uuid();  -- a researcher
  u_ed  uuid := gen_random_uuid();  -- an editor
  u_non uuid := gen_random_uuid();  -- signed in, no staff role
  sub_id uuid; pub_site uuid; hid_site uuid; r1 uuid; r2 uuid;
  n int; t text; j jsonb;
begin
  insert into auth.users (id, email) values
    (u_rev, 'ks-check-reviewer@example.invalid'), (u_res, 'ks-check-researcher@example.invalid'),
    (u_ed, 'ks-check-editor@example.invalid'), (u_non, 'ks-check-nobody@example.invalid');
  update public.profiles set role = 'reviewer',   display_name = 'Check Reviewer'   where id = u_rev;
  update public.profiles set role = 'researcher', display_name = 'Check Researcher' where id = u_res;
  update public.profiles set role = 'editor',     display_name = 'Check Editor'     where id = u_ed;
  select id into sub_id from public.submissions where status = 'new' order by created_at limit 1;
  select s.id into pub_site from public.sacred_sites s where public.site_is_public(s.status, s.sensitivity) order by s.slug limit 1;
  select s.id into hid_site from public.sacred_sites s where not public.site_is_public(s.status, s.sensitivity) order by s.slug limit 1;
  r := r || jsonb_build_object('S00_fixtures', jsonb_build_object('profiles_made', (select count(*) from public.profiles where id in (u_rev, u_res, u_ed, u_non)),
        'has_submission', sub_id is not null, 'has_public_site', pub_site is not null, 'has_hidden_site', hid_site is not null));

  -- ------------------------------------------------------------------ submissions (0006)
  perform set_config('request.jwt.claim.sub', '', true); perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin select count(*) into n from public.submissions; r := r || jsonb_build_object('S01_visitor_reads_submissions', n);
  exception when others then r := r || jsonb_build_object('S01_visitor_reads_submissions', 'refused: ' || sqlerrm); end;
  begin update public.submissions set status = 'spam' where id = sub_id; get diagnostics n = row_count; r := r || jsonb_build_object('S02_visitor_changes_status', n || ' rows');
  exception when others then r := r || jsonb_build_object('S02_visitor_changes_status', 'refused: ' || sqlerrm); end;
  reset role;

  perform set_config('request.jwt.claim.sub', u_non::text, true);
  set local role authenticated;
  begin select count(*) into n from public.submissions; r := r || jsonb_build_object('S03_non_staff_reads_submissions', n);
  exception when others then r := r || jsonb_build_object('S03_non_staff_reads_submissions', 'refused: ' || sqlerrm); end;
  begin update public.submissions set status = 'spam' where id = sub_id; get diagnostics n = row_count; r := r || jsonb_build_object('S04_non_staff_changes_status', n || ' rows');
  exception when others then r := r || jsonb_build_object('S04_non_staff_changes_status', 'refused: ' || sqlerrm); end;
  reset role;

  perform set_config('request.jwt.claim.sub', u_res::text, true);
  set local role authenticated;
  begin select count(*) into n from public.submissions; r := r || jsonb_build_object('S05_researcher_reads_submissions', n);
  exception when others then r := r || jsonb_build_object('S05_researcher_reads_submissions', 'refused: ' || sqlerrm); end;
  reset role;

  perform set_config('request.jwt.claim.sub', u_rev::text, true);
  set local role authenticated;
  begin select count(*) into n from public.submissions; r := r || jsonb_build_object('S06_reviewer_reads_submissions', n);
  exception when others then r := r || jsonb_build_object('S06_reviewer_reads_submissions', 'refused: ' || sqlerrm); end;
  begin update public.submissions set status = 'triaged', moderator_note = 'staging check' where id = sub_id and status = 'new'; get diagnostics n = row_count;
    r := r || jsonb_build_object('S07_reviewer_records_decision', n || ' rows');
  exception when others then r := r || jsonb_build_object('S07_reviewer_records_decision', 'refused: ' || sqlerrm); end;
  begin update public.submissions set message = 'rewritten by a moderator' where id = sub_id; r := r || jsonb_build_object('S08_reviewer_rewrites_message', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S08_reviewer_rewrites_message', 'refused: ' || sqlerrm); end;
  begin update public.submissions set handled_by = u_ed where id = sub_id; r := r || jsonb_build_object('S09_reviewer_names_someone_else', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S09_reviewer_names_someone_else', 'refused: ' || sqlerrm); end;
  begin update public.submissions set moderator_note = repeat('x', 2001) where id = sub_id; r := r || jsonb_build_object('S10_note_over_2000', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S10_note_over_2000', 'refused: ' || sqlerrm); end;
  reset role;
  select jsonb_build_object('status', status, 'stamped_with_reviewer', handled_by = u_rev, 'stamped_time', handled_at is not null) into j from public.submissions where id = sub_id;
  r := r || jsonb_build_object('S11_decision_as_stored', j);
  select jsonb_build_object('rows', count(*), 'carry_sender_details', coalesce(bool_or(new_data ?| array['submitter_name', 'submitter_email'] or old_data ?| array['submitter_name', 'submitter_email']), false), 'actor_is_reviewer', coalesce(bool_and(actor = u_rev), false))
    into j from public.audit_log where table_name = 'submissions' and row_pk = sub_id::text and at >= now();
  r := r || jsonb_build_object('S12_change_log_for_decision', j);

  -- ------------------------------------------------------------------ outside resources (0007)
  perform set_config('request.jwt.claim.sub', u_res::text, true);
  set local role authenticated;
  begin
    insert into public.external_resources (kind, url, provider, provider_ref, title, creator_name) values ('video', 'https://www.youtube.com/watch?v=AAAAAAAAAAA', 'youtube', 'AAAAAAAAAAA', 'Staging check video', 'Check Channel');
    insert into public.external_resources (kind, url, title, creator_name) values ('article', 'https://example.invalid/staging-check-article', 'Staging check article', 'Check Author');
    r := r || jsonb_build_object('S20_researcher_adds_two_resources', 'ok');
  exception when others then r := r || jsonb_build_object('S20_researcher_adds_two_resources', 'refused: ' || sqlerrm); end;
  select id into r1 from public.external_resources where provider_ref = 'AAAAAAAAAAA';
  select id into r2 from public.external_resources where url = 'https://example.invalid/staging-check-article';
  begin
    insert into public.site_resources (site_id, resource_id) values (pub_site, r1), (hid_site, r2);
    insert into public.resource_notes (resource_id, claims_to_check, content_seen, sensitivity_note, found_by) values (r1, 'Says the temple is 2,000 years old.', 'title_and_description', 'Check note.', 'staging check');
    r := r || jsonb_build_object('S21_researcher_links_and_notes', 'ok');
  exception when others then r := r || jsonb_build_object('S21_researcher_links_and_notes', 'refused: ' || sqlerrm); end;
  begin insert into public.external_resources (kind, url, title, review_state) values ('article', 'https://example.invalid/x', 'Arrives approved', 'approved'); r := r || jsonb_build_object('S22_researcher_inserts_as_approved', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S22_researcher_inserts_as_approved', 'refused: ' || sqlerrm); end;
  begin update public.external_resources set review_state = 'approved' where id = r1; r := r || jsonb_build_object('S23_researcher_sets_state', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S23_researcher_sets_state', 'refused: ' || sqlerrm); end;
  begin insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor) values (r1, 'approved', 'Looks fine.', true); r := r || jsonb_build_object('S24_researcher_decides', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S24_researcher_decides', 'refused: ' || sqlerrm); end;
  begin insert into public.external_resources (kind, url, provider, provider_ref, title) values ('video', 'https://www.youtube.com/watch?v=short', 'youtube', 'short', 'Bad video id'); r := r || jsonb_build_object('S25_bad_video_id', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S25_bad_video_id', 'refused: ' || sqlerrm); end;
  reset role;

  perform set_config('request.jwt.claim.sub', '', true);
  set local role anon;
  begin select count(*) into n from public.external_resources; r := r || jsonb_build_object('S26_visitor_sees_pending_resources', n);
  exception when others then r := r || jsonb_build_object('S26_visitor_sees_pending_resources', 'refused: ' || sqlerrm); end;
  reset role;

  perform set_config('request.jwt.claim.sub', u_ed::text, true);
  set local role authenticated;
  begin insert into public.resource_decisions (resource_id, decision, reason) values (r1, 'approved', 'Approved without watching.'); r := r || jsonb_build_object('S27_approve_without_viewing', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S27_approve_without_viewing', 'refused: ' || sqlerrm); end;
  begin insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor) values (r1, 'approved', 'no', true); r := r || jsonb_build_object('S28_approve_without_reason', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S28_approve_without_reason', 'refused: ' || sqlerrm); end;
  begin insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor, decided_by) values (r1, 'approved', 'Under another name.', true, u_rev); r := r || jsonb_build_object('S29_decide_under_another_name', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S29_decide_under_another_name', 'refused: ' || sqlerrm); end;
  begin
    insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor) values (r1, 'approved', 'Watched in full; a tourism department film about this temple.', true);
    insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor) values (r2, 'approved', 'Read in full; relevant.', true);
    r := r || jsonb_build_object('S30_editor_approves_both', 'ok');
  exception when others then r := r || jsonb_build_object('S30_editor_approves_both', 'refused: ' || sqlerrm); end;
  begin update public.external_resources set sensitivity = 'restricted' where id = r1; r := r || jsonb_build_object('S31_restrict_while_approved', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S31_restrict_while_approved', 'refused: ' || sqlerrm); end;
  begin update public.resource_decisions set reason = 'edited afterwards' where resource_id = r1; r := r || jsonb_build_object('S32_editor_edits_a_decision', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S32_editor_edits_a_decision', 'refused: ' || sqlerrm); end;
  begin delete from public.resource_decisions where resource_id = r1; r := r || jsonb_build_object('S33_editor_deletes_a_decision', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S33_editor_deletes_a_decision', 'refused: ' || sqlerrm); end;
  reset role;
  select jsonb_build_object('state', review_state, 'reviewed_by_editor', reviewed_by = u_ed, 'reviewed_at_set', reviewed_at is not null) into j from public.external_resources where id = r1;
  r := r || jsonb_build_object('S34_approved_as_stored', j);

  perform set_config('request.jwt.claim.sub', '', true);
  set local role anon;
  begin select coalesce(string_agg(title, '; ' order by title), '(nothing)') into t from public.external_resources; r := r || jsonb_build_object('S35_visitor_sees_after_approval', t);
  exception when others then r := r || jsonb_build_object('S35_visitor_sees_after_approval', 'refused: ' || sqlerrm); end;
  begin select count(*) into n from public.site_resources; r := r || jsonb_build_object('S36_visitor_sees_links', n);
  exception when others then r := r || jsonb_build_object('S36_visitor_sees_links', 'refused: ' || sqlerrm); end;
  begin select count(*) into n from public.resource_notes; r := r || jsonb_build_object('S37_visitor_reads_staff_notes', n);
  exception when others then r := r || jsonb_build_object('S37_visitor_reads_staff_notes', 'refused: ' || sqlerrm); end;
  begin select count(*) into n from public.resource_decisions; r := r || jsonb_build_object('S38_visitor_reads_decisions', n);
  exception when others then r := r || jsonb_build_object('S38_visitor_reads_decisions', 'refused: ' || sqlerrm); end;
  reset role;

  perform set_config('request.jwt.claim.sub', u_non::text, true);
  set local role authenticated;
  begin select (select count(*) from public.external_resources) || ' resources, ' || (select count(*) from public.resource_notes) || ' notes, ' || (select count(*) from public.resource_decisions) || ' decisions' into t;
    r := r || jsonb_build_object('S39_non_staff_sees', t);
  exception when others then r := r || jsonb_build_object('S39_non_staff_sees', 'refused: ' || sqlerrm); end;
  reset role;

  perform set_config('request.jwt.claim.sub', u_res::text, true);
  set local role authenticated;
  begin update public.external_resources set title = 'Changed after approval' where id = r1; get diagnostics n = row_count; r := r || jsonb_build_object('S40_researcher_edits_approved', n || ' rows');
  exception when others then r := r || jsonb_build_object('S40_researcher_edits_approved', 'refused: ' || sqlerrm); end;
  reset role;

  -- Even the database owner cannot change a state without a decision behind it.
  begin update public.external_resources set review_state = 'rejected' where id = r1; r := r || jsonb_build_object('S41_owner_changes_state_directly', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S41_owner_changes_state_directly', 'refused: ' || sqlerrm); end;
  begin insert into public.resource_decisions (resource_id, decision, reason, seen_by_editor, decided_by) values (r1, 'rejected', 'Named a researcher as the editor.', true, u_res); r := r || jsonb_build_object('S42_owner_names_a_non_editor', 'ALLOWED');
  exception when others then r := r || jsonb_build_object('S42_owner_names_a_non_editor', 'refused: ' || sqlerrm); end;

  perform set_config('request.jwt.claim.sub', u_ed::text, true);
  set local role authenticated;
  begin insert into public.resource_decisions (resource_id, decision, reason) values (r1, 'on_hold', 'Held while the rights are checked.'); r := r || jsonb_build_object('S43_editor_holds', 'ok');
  exception when others then r := r || jsonb_build_object('S43_editor_holds', 'refused: ' || sqlerrm); end;
  reset role;

  perform set_config('request.jwt.claim.sub', '', true);
  set local role anon;
  begin select count(*) into n from public.external_resources; r := r || jsonb_build_object('S44_visitor_sees_after_hold', n);
  exception when others then r := r || jsonb_build_object('S44_visitor_sees_after_hold', 'refused: ' || sqlerrm); end;
  reset role;

  select jsonb_object_agg(table_name, c) into j from (select table_name, count(*) c from public.audit_log where table_name in ('external_resources', 'site_resources', 'resource_notes', 'resource_decisions') and at >= now() group by 1) x;
  r := r || jsonb_build_object('S45_change_log_rows', j);

  raise exception 'KSCHECK %', r::text;
end
$check$;
