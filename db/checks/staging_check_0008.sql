-- staging_check_0008.sql
-- Repeats the main access checks for 0008 (calendar tables) on a live database and leaves nothing behind.
--
-- One statement. It creates throwaway users and calendar rows, acts as each user and as a
-- visitor, collects what happened, and then ALWAYS ends by raising an error that carries the
-- results, so the database undoes everything it wrote. Run it in the SQL editor and read the "error".
-- "refused: ..." is a refusal by the database; the expected ones are listed in the key names.
do $check$
declare
  r jsonb := '{}'::jsonb;
  u_rev uuid := gen_random_uuid(); u_res uuid := gen_random_uuid();
  u_ed  uuid := gen_random_uuid(); u_non uuid := gen_random_uuid();
  run_id uuid := gen_random_uuid(); d1 uuid := gen_random_uuid(); d2 uuid := gen_random_uuid();
  pub_id uuid := gen_random_uuid(); ed_id uuid := gen_random_uuid();
  conv text := 'KS-Check-' || substr(md5(random()::text), 1, 8);
  loc text := 'ks-check-' || substr(md5(random()::text), 1, 8);
  otype text := 'ks-check-' || substr(md5(random()::text), 1, 8);
  n int; t text;
begin
  insert into auth.users (id, email) values
    (u_rev, 'ks-check-reviewer@example.invalid'), (u_res, 'ks-check-researcher@example.invalid'),
    (u_ed, 'ks-check-editor@example.invalid'), (u_non, 'ks-check-nobody@example.invalid');
  update public.profiles set role = 'reviewer'   where id = u_rev;
  update public.profiles set role = 'researcher' where id = u_res;
  update public.profiles set role = 'editor'     where id = u_ed;
  r := r || jsonb_build_object('C00_pc_tables', (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relname like 'pc\_%'),
        'C00_rls_on_all', (select bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relname like 'pc\_%'));

  -- editor: convention and place
  perform set_config('request.jwt.claim.sub', u_ed::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_ed, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.pc_conventions (code, label, library_name, library_version, ayanamsa_at_epoch, ayanamsa_epoch_jd,
      sunrise_altitude_deg, sunrise_definition, month_start_rule, ekadashi_rule, arunodaya_minutes)
    values (conv, 'check', 'astronomy-engine', '2.1.19', 23.245524743, 2435553.5, -0.78333, 'check', 'three-fifths-daytime', 'arunodaya', 96);
    insert into public.pc_locations (code, name_en, latitude, longitude) values (loc, 'Check place', 10.5, 76.2);
    insert into public.pc_observance_types (code, name_en) values (otype, 'Check observance');
    r := r || jsonb_build_object('C01_editor_adds_convention_place_type', 'ok');
  exception when others then r := r || jsonb_build_object('C01_editor_adds_convention_place_type', 'refused: ' || sqlerrm); end;
  begin update public.pc_conventions set label = 'changed' where code = conv; get diagnostics n = row_count; r := r || jsonb_build_object('C02_editor_edits_convention_expect_refused', n || ' rows');
  exception when others then r := r || jsonb_build_object('C02_editor_edits_convention_expect_refused', 'refused: ' || sqlerrm); end;
  reset role;

  -- researcher: run, span, day, two pending dates
  perform set_config('request.jwt.claim.sub', u_res::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_res, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.pc_generation_runs (id, convention_code, location_code, covers_from, covers_to, library_name, library_version,
      generator_version, generated_at, checksum_sha256, row_count)
    values (run_id, conv, loc, '2026-11-01', '2026-11-30', 'astronomy-engine', '2.1.19', 'check', now(), repeat('a', 64), 1);
    insert into public.pc_spans (convention_code, run_id, kind, number, starts_at, ends_at) values (conv, run_id, 'tithi', 11, '2026-11-20 01:46Z', '2026-11-21 01:02Z');
    insert into public.pc_days (convention_code, location_code, civil_date, run_id, ml_year, ml_month, ml_day, sunrise, sunset,
      tithi_at_sunrise, nakshatra_at_sunrise, yoga_at_sunrise, karana_at_sunrise)
    values (conv, loc, '2026-11-21', run_id, 1202, 4, 5, '2026-11-21 00:53Z', '2026-11-21 12:29Z', 11, 26, 15, 21);
    insert into public.pc_observance_dates (id, type_code, civil_date, origin, run_id, rule_variant)
    values (d1, otype, '2026-11-21', 'computed', run_id, 'arunodaya'), (d2, otype, '2026-11-20', 'computed', run_id, 'six-nazhika');
    r := r || jsonb_build_object('C03_researcher_writes_run_span_day_dates', (select string_agg(status::text, ',') from public.pc_observance_dates where id in (d1, d2)));
  exception when others then r := r || jsonb_build_object('C03_researcher_writes_run_span_day_dates', 'refused: ' || sqlerrm); end;
  begin update public.pc_observance_dates set status = 'approved' where id = d1; r := r || jsonb_build_object('C04_researcher_approves_expect_refused', 'not refused');
  exception when others then r := r || jsonb_build_object('C04_researcher_approves_expect_refused', 'refused: ' || sqlerrm); end;
  begin insert into public.pc_reviews (target, target_id, decision, note) values ('observance_date', d1, 'approved', 'check');
    r := r || jsonb_build_object('C05_researcher_reviews_expect_refused', 'not refused');
  exception when others then r := r || jsonb_build_object('C05_researcher_reviews_expect_refused', 'refused: ' || sqlerrm); end;
  begin
    insert into public.pc_publications (id, name_en) values (pub_id, 'Check almanac');
    insert into public.pc_editions (id, publication_id, edition_label) values (ed_id, pub_id, 'check');
    insert into public.pc_published_values (edition_id, civil_date, field, value_text) values (ed_id, '2026-11-21', 'tithi_end', 'check');
    insert into public.pc_comparisons (run_id, edition_id, civil_date, field, status) values (run_id, ed_id, '2026-11-21', 'tithi_end', 'match');
    r := r || jsonb_build_object('C06_researcher_stores_printed_value_and_comparison', 'ok');
  exception when others then r := r || jsonb_build_object('C06_researcher_stores_printed_value_and_comparison', 'refused: ' || sqlerrm); end;
  reset role;

  -- visitor and non-staff before review
  perform set_config('request.jwt.claim.sub', '', true); perform set_config('request.jwt.claims', '', true);
  set local role anon;
  r := r || jsonb_build_object('C07_visitor_reads_check_day_and_span',
        (select count(*) from public.pc_days where convention_code = conv) || ',' || (select count(*) from public.pc_spans where convention_code = conv));
  r := r || jsonb_build_object('C08_visitor_reads_pending_dates', (select count(*) from public.pc_observance_dates where id in (d1, d2)));
  r := r || jsonb_build_object('C09_visitor_reads_unreviewed_type', (select count(*) from public.pc_observance_types where code = otype));
  begin select count(*) into n from public.pc_published_values; r := r || jsonb_build_object('C10_visitor_reads_printed_values_expect_refused', n);
  exception when others then r := r || jsonb_build_object('C10_visitor_reads_printed_values_expect_refused', 'refused: ' || sqlerrm); end;
  begin select count(*) into n from public.pc_comparisons; r := r || jsonb_build_object('C11_visitor_reads_comparisons_expect_refused', n);
  exception when others then r := r || jsonb_build_object('C11_visitor_reads_comparisons_expect_refused', 'refused: ' || sqlerrm); end;
  reset role;
  perform set_config('request.jwt.claim.sub', u_non::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_non, 'role', 'authenticated')::text, true);
  set local role authenticated;
  r := r || jsonb_build_object('C12_non_staff_reads_printed_values', (select count(*) from public.pc_published_values));
  reset role;

  -- reviewer decides
  perform set_config('request.jwt.claim.sub', u_rev::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_rev, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.pc_reviews (target, target_id, decision, note) values ('observance_date', d1, 'approved', 'staging check');
    insert into public.pc_reviews (target, target_id, decision, note) values ('generation_run', run_id, 'compared', 'staging check');
    r := r || jsonb_build_object('C13_reviewer_decides',
          (select status::text || ' by reviewer ' || (reviewed_by = u_rev) from public.pc_observance_dates where id = d1)
          || ', run ' || (select validation_status::text from public.pc_generation_runs where id = run_id));
  exception when others then r := r || jsonb_build_object('C13_reviewer_decides', 'refused: ' || sqlerrm); end;
  begin update public.pc_reviews set note = 'changed' where target_id = d1; get diagnostics n = row_count; r := r || jsonb_build_object('C14_reviewer_edits_review_expect_refused', n || ' rows');
  exception when others then r := r || jsonb_build_object('C14_reviewer_edits_review_expect_refused', 'refused: ' || sqlerrm); end;
  reset role;

  perform set_config('request.jwt.claim.sub', u_res::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', u_res, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin update public.pc_observance_dates set civil_date = '2026-11-22' where id = d1; r := r || jsonb_build_object('C15_researcher_moves_approved_date_expect_refused', 'not refused');
  exception when others then r := r || jsonb_build_object('C15_researcher_moves_approved_date_expect_refused', 'refused: ' || sqlerrm); end;
  reset role;

  -- the SQL editor itself (owner role, bypasses row level security)
  perform set_config('request.jwt.claim.sub', '', true); perform set_config('request.jwt.claims', '', true);
  begin update public.pc_observance_dates set status = 'approved' where id = d2; r := r || jsonb_build_object('C16_sql_editor_approves_without_review_expect_refused', 'not refused');
  exception when others then r := r || jsonb_build_object('C16_sql_editor_approves_without_review_expect_refused', 'refused: ' || sqlerrm); end;
  begin insert into public.pc_reviews (target, target_id, decision, note, decided_by) values ('observance_date', d2, 'approved', 'check', u_res);
    r := r || jsonb_build_object('C17_sql_editor_review_by_researcher_expect_refused', 'not refused');
  exception when others then r := r || jsonb_build_object('C17_sql_editor_review_by_researcher_expect_refused', 'refused: ' || sqlerrm); end;
  begin update public.pc_conventions set label = 'changed' where code = conv; r := r || jsonb_build_object('C18_sql_editor_edits_convention_expect_refused', 'not refused');
  exception when others then r := r || jsonb_build_object('C18_sql_editor_edits_convention_expect_refused', 'refused: ' || sqlerrm); end;

  set local role anon;
  r := r || jsonb_build_object('C19_visitor_reads_approved_dates', (select count(*) from public.pc_observance_dates where id in (d1, d2)));
  reset role;
  r := r || jsonb_build_object('C20_log_rows_written', (select count(*) from public.audit_log where table_name like 'pc\_%' and at >= now()));

  raise exception 'KSCHECK0008 %', r::text;
end $check$;
