-- Kshetra Sannidhi: access rules
-- Principles:
--   1. The public role can read only what is publishable, and can write only submissions.
--   2. Staff rights come from profiles.role and are checked in the database, not in the app.
--   3. Publishing and verifying need a named human with the right role.
--   4. Every change to research content is written to an append-only audit log.

-- ---------------------------------------------------------------------------
-- Role and visibility helpers
-- ---------------------------------------------------------------------------
create or replace function public.has_role(min_role public.staff_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select p.role >= min_role from public.profiles p
      where p.id = (select auth.uid()) and p.is_active),
    false)
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_role('researcher'::public.staff_role)
$$;

-- Preview mode lets a non-production environment show source-supported records
-- that no human has reviewed yet. Production keeps the default: published only.
create or replace function public.preview_mode() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.value #>> '{}' from public.app_settings s where s.key = 'public_min_record_status'),
    'published') = 'source_supported'
$$;

create or replace function public.site_is_public(p_status public.record_status, p_sensitivity public.sensitivity_level)
returns boolean language sql stable set search_path = '' as $$
  select p_sensitivity = 'public'
     and (p_status = 'published'
          or (p_status in ('source_supported', 'human_reviewed') and public.preview_mode()))
$$;

create or replace function public.claim_status_is_public(p public.claim_status) returns boolean
language sql immutable set search_path = '' as $$
  select p in ('verified', 'multi_source', 'single_source', 'traditional_account', 'disputed', 'outdated')
$$;

-- Researchers may edit a site until it is published. After that only editors may.
create or replace function public.can_edit_site(p_site uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_role('editor'::public.staff_role)
      or (public.has_role('researcher'::public.staff_role)
          and exists (select 1 from public.sacred_sites s where s.id = p_site and s.status <> 'published'))
$$;

create or replace function public.can_edit_claim(p_claim uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.claims c where c.id = p_claim and public.can_edit_site(c.site_id))
$$;

-- ---------------------------------------------------------------------------
-- Profiles are created automatically for every new auth user
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 120), ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Guards: who may review, publish and verify
-- ---------------------------------------------------------------------------
create or replace function public.guard_site_status() returns trigger
language plpgsql set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    return new;  -- privileged database session; table constraints still apply
  end if;

  if tg_op = 'UPDATE' and old.status = 'published' and not public.has_role('editor') then
    raise exception 'only editors can change a published site' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' or new.status is distinct from old.status then
    if new.status = 'published' and not public.has_role('editor') then
      raise exception 'only editors can publish a site' using errcode = '42501';
    end if;
    if new.status = 'human_reviewed' and not public.has_role('reviewer') then
      raise exception 'only reviewers can mark a site human-reviewed' using errcode = '42501';
    end if;
    if new.status in ('human_reviewed', 'published')
       and (tg_op = 'INSERT' or old.status not in ('human_reviewed', 'published')) then
      new.reviewed_by := uid;
      new.reviewed_at := now();
    end if;
    if new.status = 'published' then
      new.published_by := uid;
      new.published_at := now();
    end if;
  end if;
  return new;
end $$;

create trigger guard_site_status before insert or update on public.sacred_sites
  for each row execute function public.guard_site_status();

create or replace function public.guard_claim_status() returns trigger
language plpgsql set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    return new;
  end if;
  if new.status = 'verified' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    if not public.has_role('reviewer') then
      raise exception 'only reviewers can mark a claim verified' using errcode = '42501';
    end if;
    new.reviewed_by := uid;
    new.reviewed_at := now();
    new.verified_at := now();
    new.review := 'human_reviewed';
  end if;
  return new;
end $$;

create trigger guard_claim_status before insert or update on public.claims
  for each row execute function public.guard_claim_status();

-- ---------------------------------------------------------------------------
-- Audit log
-- ---------------------------------------------------------------------------
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  j_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  j_new jsonb := case when tg_op in ('UPDATE', 'INSERT') then to_jsonb(new) end;
  j     jsonb := coalesce(j_new, j_old);
begin
  insert into public.audit_log (table_name, row_pk, action, old_data, new_data, actor, db_role)
  values (
    tg_table_name,
    coalesce(j ->> 'id', j ->> 'key', j ->> 'claim_id', j ->> 'site_id'),
    tg_op, j_old, j_new,
    (select auth.uid()),
    coalesce(nullif(current_setting('role', true), 'none'), session_user)
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'sacred_sites', 'site_names', 'site_locations', 'site_deities', 'site_festivals', 'site_practices',
    'site_texts', 'media_assets', 'claims', 'claim_evidence', 'claim_translations', 'claim_relations',
    'sources', 'profiles', 'app_settings'
  ] loop
    execute format('create trigger audit_row after insert or update or delete on public.%I for each row execute function public.audit_row()', t);
  end loop;
end $$;

create trigger audit_row after update or delete on public.submissions
  for each row execute function public.audit_row();

-- ---------------------------------------------------------------------------
-- Row level security: enable everywhere, then start from zero privileges
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'languages', 'states', 'districts', 'site_types', 'claim_types', 'source_categories',
    'organizations', 'historical_periods', 'profiles', 'sources', 'sacred_sites', 'site_research',
    'site_names', 'site_locations', 'deities', 'site_deities', 'festivals', 'practices',
    'claims', 'claim_evidence', 'claim_relations', 'claim_translations', 'site_texts',
    'site_festivals', 'site_practices', 'media_assets', 'submissions', 'verification_reviews',
    'audit_log', 'app_settings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Fixed reference vocabularies: everyone reads, editors maintain
do $$
declare t text;
begin
  foreach t in array array['languages', 'states', 'districts', 'site_types', 'claim_types', 'source_categories'] loop
    execute format('create policy public_read on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy editor_insert on public.%I for insert to authenticated with check ((select public.has_role(''editor'')))', t);
    execute format('create policy editor_update on public.%I for update to authenticated using ((select public.has_role(''editor''))) with check ((select public.has_role(''editor'')))', t);
    execute format('create policy admin_delete on public.%I for delete to authenticated using ((select public.has_role(''admin'')))', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Growing vocabularies: everyone reads, researchers add, editors delete
do $$
declare t text;
begin
  foreach t in array array['organizations', 'historical_periods', 'deities', 'festivals', 'practices'] loop
    execute format('create policy public_read on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy researcher_insert on public.%I for insert to authenticated with check ((select public.has_role(''researcher'')))', t);
    execute format('create policy researcher_update on public.%I for update to authenticated using ((select public.has_role(''researcher''))) with check ((select public.has_role(''researcher'')))', t);
    execute format('create policy editor_delete on public.%I for delete to authenticated using ((select public.has_role(''editor'')))', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Sources
create policy sources_read on public.sources for select to anon, authenticated
  using (is_public or (select public.is_staff()));
create policy sources_insert on public.sources for insert to authenticated
  with check ((select public.has_role('researcher')));
create policy sources_update on public.sources for update to authenticated
  using ((select public.has_role('researcher'))) with check ((select public.has_role('researcher')));
create policy sources_delete on public.sources for delete to authenticated
  using ((select public.has_role('editor')));
grant select on public.sources to anon, authenticated;
grant insert, update, delete on public.sources to authenticated;

-- Sacred sites
create policy sites_read on public.sacred_sites for select to anon, authenticated
  using (
    (sensitivity = 'public'
      and (status = 'published'
           or (status in ('source_supported', 'human_reviewed') and (select public.preview_mode()))))
    or (select public.is_staff())
  );
create policy sites_insert on public.sacred_sites for insert to authenticated
  with check ((select public.has_role('researcher')));
create policy sites_update on public.sacred_sites for update to authenticated
  using ((select public.has_role('researcher'))) with check ((select public.has_role('researcher')));
create policy sites_delete on public.sacred_sites for delete to authenticated
  using ((select public.has_role('admin')));
grant select on public.sacred_sites to anon, authenticated;
grant insert, update, delete on public.sacred_sites to authenticated;

-- Internal research notes: staff only
create policy site_research_staff on public.site_research for all to authenticated
  using ((select public.is_staff())) with check (public.can_edit_site(site_id));
grant select, insert, update, delete on public.site_research to authenticated;

-- Children of a site: visible exactly when the parent site is visible
do $$
declare t text;
begin
  foreach t in array array['site_names', 'site_locations', 'site_deities', 'site_festivals', 'site_practices', 'site_texts'] loop
    execute format('create policy public_read on public.%I for select to anon, authenticated using (exists (select 1 from public.sacred_sites s where s.id = site_id))', t);
    execute format('create policy staff_insert on public.%I for insert to authenticated with check (public.can_edit_site(site_id))', t);
    execute format('create policy staff_update on public.%I for update to authenticated using (public.can_edit_site(site_id)) with check (public.can_edit_site(site_id))', t);
    execute format('create policy staff_delete on public.%I for delete to authenticated using (public.can_edit_site(site_id))', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Media: approved always, pending only in preview mode
create policy media_read on public.media_assets for select to anon, authenticated
  using (
    exists (select 1 from public.sacred_sites s where s.id = site_id)
    and (moderation = 'approved'
         or (moderation = 'pending' and (select public.preview_mode()))
         or (select public.is_staff()))
  );
create policy media_insert on public.media_assets for insert to authenticated with check (public.can_edit_site(site_id));
create policy media_update on public.media_assets for update to authenticated
  using (public.can_edit_site(site_id)) with check (public.can_edit_site(site_id));
create policy media_delete on public.media_assets for delete to authenticated using (public.can_edit_site(site_id));
grant select on public.media_assets to anon, authenticated;
grant insert, update, delete on public.media_assets to authenticated;

-- Claims: the public never sees unverified, community or rejected claims
create policy claims_read on public.claims for select to anon, authenticated
  using (
    exists (select 1 from public.sacred_sites s where s.id = site_id)
    and (public.claim_status_is_public(status) or (select public.is_staff()))
  );
create policy claims_insert on public.claims for insert to authenticated with check (public.can_edit_site(site_id));
create policy claims_update on public.claims for update to authenticated
  using (public.can_edit_site(site_id)) with check (public.can_edit_site(site_id));
create policy claims_delete on public.claims for delete to authenticated using (public.can_edit_site(site_id));
grant select on public.claims to anon, authenticated;
grant insert, update, delete on public.claims to authenticated;

do $$
declare t text;
begin
  foreach t in array array['claim_evidence', 'claim_translations'] loop
    execute format('create policy public_read on public.%I for select to anon, authenticated using (exists (select 1 from public.claims c where c.id = claim_id))', t);
    execute format('create policy staff_insert on public.%I for insert to authenticated with check (public.can_edit_claim(claim_id))', t);
    execute format('create policy staff_update on public.%I for update to authenticated using (public.can_edit_claim(claim_id)) with check (public.can_edit_claim(claim_id))', t);
    execute format('create policy staff_delete on public.%I for delete to authenticated using (public.can_edit_claim(claim_id))', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

create policy claim_relations_read on public.claim_relations for select to anon, authenticated
  using (exists (select 1 from public.claims c where c.id = claim_id)
     and exists (select 1 from public.claims c where c.id = related_claim_id));
create policy claim_relations_insert on public.claim_relations for insert to authenticated with check (public.can_edit_claim(claim_id));
create policy claim_relations_delete on public.claim_relations for delete to authenticated using (public.can_edit_claim(claim_id));
grant select on public.claim_relations to anon, authenticated;
grant insert, delete on public.claim_relations to authenticated;

-- Profiles: a user sees their own row, staff see colleagues, only admins change roles
create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()));
create policy profiles_admin_update on public.profiles for update to authenticated
  using ((select public.has_role('admin'))) with check ((select public.has_role('admin')));
grant select, update on public.profiles to authenticated;

-- Submissions: anyone may send one; nobody but moderators can read or change them
create policy submissions_insert on public.submissions for insert to anon, authenticated
  with check (
    status = 'new' and moderator_note is null and handled_by is null and handled_at is null
    and (submitted_by is null or submitted_by = (select auth.uid()))
  );
create policy submissions_read on public.submissions for select to authenticated
  using (submitted_by = (select auth.uid()) or (select public.has_role('reviewer')));
create policy submissions_moderate on public.submissions for update to authenticated
  using ((select public.has_role('reviewer'))) with check ((select public.has_role('reviewer')));
create policy submissions_delete on public.submissions for delete to authenticated
  using ((select public.has_role('admin')));
grant insert (kind, site_id, claim_id, subject, message, evidence_url, evidence_note, language_code, submitter_name, submitter_email)
  on public.submissions to anon, authenticated;
grant select, update, delete on public.submissions to authenticated;

-- Verification reviews: written by reviewers under their own name, never edited
create policy reviews_read on public.verification_reviews for select to authenticated
  using ((select public.is_staff()));
create policy reviews_insert on public.verification_reviews for insert to authenticated
  with check ((select public.has_role('reviewer')) and reviewer_id = (select auth.uid()));
grant select, insert on public.verification_reviews to authenticated;

-- Audit log: editors read, nobody writes directly
create policy audit_read on public.audit_log for select to authenticated
  using ((select public.has_role('editor')));
grant select on public.audit_log to authenticated;

-- Settings: public keys are readable, admins change them
create policy settings_read on public.app_settings for select to anon, authenticated
  using (is_public or (select public.has_role('admin')));
create policy settings_admin_insert on public.app_settings for insert to authenticated with check ((select public.has_role('admin')));
create policy settings_admin_update on public.app_settings for update to authenticated
  using ((select public.has_role('admin'))) with check ((select public.has_role('admin')));
grant select on public.app_settings to anon, authenticated;
grant insert, update on public.app_settings to authenticated;

-- Trigger and internal functions are not callable through the API
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.audit_row() from public, anon, authenticated;
revoke all on function public.guard_site_status() from public, anon, authenticated;
revoke all on function public.guard_claim_status() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
