-- 0007_external_resources.sql
-- "Explore further": videos, documentaries, articles, photographs, archive items and
-- official pages that a reader can go on to from a record.
--
-- Three rules are built into the tables:
--   1. A resource is not evidence. Nothing here refers to a claim, and no claim's
--      status can depend on a resource.
--   2. A resource starts as pending. Its state changes only when a signed-in editor
--      records a decision with a reason, and an approval also needs the editor's
--      statement that they have watched or read it.
--   3. The public can read a resource only when it is approved, not restricted, and
--      linked to a record the public can already see.
--
-- New objects only. No existing table, row or policy changes, except that the change
-- log learns to label rows of the new tables. Run once.
-- To undo: db/rollback/0007_external_resources_rollback.sql

create type public.resource_review_state as enum ('pending', 'approved', 'rejected', 'on_hold');

-- ---------------------------------------------------------------------------
-- 1. The resource: what a reader would be shown
-- ---------------------------------------------------------------------------
create table public.external_resources (
  id                  uuid primary key default gen_random_uuid(),
  kind                text not null check (kind in ('video', 'article', 'photograph', 'archive', 'official', 'other')),
  url                 text not null check (url ~* '^https?://' and length(url) <= 1000),
  provider            text not null default 'web'
                      check (provider in ('youtube', 'vimeo', 'internet_archive', 'wikimedia_commons', 'web')),
  provider_ref        text check (provider_ref is null or length(provider_ref) <= 200),
  title               text not null check (length(btrim(title)) between 1 and 300),
  title_language      text references public.languages(code),
  creator_name        text check (creator_name is null or length(creator_name) <= 200),
  creator_url         text check (creator_url is null or (creator_url ~* '^https?://' and length(creator_url) <= 1000)),
  publisher_name      text check (publisher_name is null or length(publisher_name) <= 200),
  publisher_type      text not null default 'unknown'
                      check (publisher_type in ('temple_or_devaswom', 'government', 'university', 'cultural_institution',
                                                'news_media', 'independent_creator', 'commercial', 'unknown')),
  published_on        date,
  published_precision text check (published_precision in ('day', 'month', 'year')),
  language_codes      text[] not null default '{}'
                      check (array_to_string(language_codes, ',') ~ '^([a-z]{2,3}(,[a-z]{2,3})*)?$'),
  duration_seconds    integer check (duration_seconds is null or duration_seconds between 1 and 172800),
  nature              text not null default 'unclassified'
                      check (nature in ('educational', 'documentary', 'promotional', 'devotional', 'news', 'unclassified')),
  topics              text[] not null default '{}'
                      check (topics <@ array['history', 'architecture', 'deity', 'festival', 'ritual', 'legend', 'art_form',
                                             'visitor_information', 'conservation', 'inscription', 'interview', 'general']::text[]),
  embed_allowed       boolean,
  licence             text check (licence is null or length(licence) <= 200),
  sensitivity         public.sensitivity_level not null default 'public',
  source_id           uuid references public.sources(id) on delete set null,
  origin              public.content_origin not null default 'human_research',
  review_state        public.resource_review_state not null default 'pending',
  reviewed_by         uuid references auth.users(id),
  reviewed_at         timestamptz,
  checked_on          date,
  created_by          uuid references auth.users(id) default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint youtube_needs_video_id
    check (provider <> 'youtube' or (provider_ref is not null and provider_ref ~ '^[A-Za-z0-9_-]{11}$')),
  constraint date_and_precision_together
    check ((published_on is null) = (published_precision is null)),
  constraint approved_needs_editor
    check (review_state <> 'approved' or (reviewed_by is not null and reviewed_at is not null)),
  constraint approved_needs_credit
    check (review_state <> 'approved'
           or coalesce(nullif(btrim(creator_name), ''), nullif(btrim(publisher_name), '')) is not null),
  constraint restricted_never_approved
    check (not (sensitivity = 'restricted' and review_state = 'approved'))
);
create unique index external_resources_url_unique on public.external_resources (lower(url));
create unique index external_resources_provider_ref_unique
  on public.external_resources (provider, provider_ref) where provider_ref is not null;
create index external_resources_state_idx on public.external_resources (review_state, created_at desc);

comment on table public.external_resources is 'Outside videos, articles, photographs, archive items and official pages offered as further reading or viewing. Never evidence for a claim.';
comment on column public.external_resources.url is 'The original address, kept exactly as found. Nothing is downloaded or rehosted.';
comment on column public.external_resources.provider_ref is 'The provider''s own identifier. For YouTube, the 11-character video id.';
comment on column public.external_resources.title is 'The title as the maker published it, in its own language. Not translated.';
comment on column public.external_resources.published_on is 'Only when the source states it. With published_precision year, only the year is meaningful.';
comment on column public.external_resources.nature is 'What kind of content it is. A promotional or devotional resource is never presented as independent research.';
comment on column public.external_resources.embed_allowed is 'True only when the provider reports that embedding is allowed. Unknown means the site shows a plain link.';
comment on column public.external_resources.source_id is 'The same item in the source registry, if it is registered there. This does not make the resource evidence.';
comment on column public.external_resources.review_state is 'pending until an editor decides. It always equals the latest row in resource_decisions.';

-- ---------------------------------------------------------------------------
-- 2. Which records a resource belongs with
-- ---------------------------------------------------------------------------
create table public.site_resources (
  site_id     uuid not null references public.sacred_sites(id) on delete cascade,
  resource_id uuid not null references public.external_resources(id) on delete cascade,
  relevance   text not null default 'main_subject' check (relevance in ('main_subject', 'covers_in_part')),
  sort_order  smallint not null default 100,
  created_by  uuid references auth.users(id) default auth.uid(),
  created_at  timestamptz not null default now(),
  primary key (site_id, resource_id)
);
create index site_resources_resource_idx on public.site_resources (resource_id);
comment on table public.site_resources is 'Links a resource to each record it is about. One resource may serve several records.';

-- ---------------------------------------------------------------------------
-- 3. Working notes, for staff only
-- ---------------------------------------------------------------------------
create table public.resource_notes (
  resource_id     uuid primary key references public.external_resources(id) on delete cascade,
  claims_to_check text check (claims_to_check is null or length(claims_to_check) <= 4000),
  claims_support  text not null default 'not_assessed'
                  check (claims_support in ('not_assessed', 'independent_support', 'partial_support', 'no_independent_support')),
  content_seen    text not null default 'not_recorded'
                  check (content_seen in ('not_recorded', 'provider_data_only', 'title_only', 'title_and_description',
                                          'seen_in_part', 'seen_in_full')),
  rights_note     text check (rights_note is null or length(rights_note) <= 1000),
  sensitivity_note text check (sensitivity_note is null or length(sensitivity_note) <= 1000),
  research_notes  text check (research_notes is null or length(research_notes) <= 4000),
  found_by        text check (found_by is null or length(found_by) <= 120),
  updated_at      timestamptz not null default now()
);
comment on table public.resource_notes is 'Internal notes on a resource. Kept apart from the public row, as site_research is kept apart from sacred_sites.';
comment on column public.resource_notes.claims_to_check is 'Factual claims the resource makes that would need an independent written source before the site repeated them.';
comment on column public.resource_notes.claims_support is 'Whether those claims have independent support. A judgement about the resource, never a status for any claim.';
comment on column public.resource_notes.content_seen is 'How much of the resource whoever described it actually saw.';
comment on column public.resource_notes.sensitivity_note is 'Why whoever found the resource thinks an editor should look closely before showing it: a sacred or private place, children, a live dispute. A resource that arrives with such a note arrives restricted.';

-- ---------------------------------------------------------------------------
-- 4. Decisions: who decided, what, and why. Added to, never edited.
-- ---------------------------------------------------------------------------
create table public.resource_decisions (
  id             bigint generated always as identity primary key,
  resource_id    uuid not null references public.external_resources(id) on delete cascade,
  decision       public.resource_review_state not null,
  reason         text not null check (length(btrim(reason)) between 3 and 2000),
  seen_by_editor boolean not null default false,
  decided_by     uuid not null references auth.users(id) default auth.uid(),
  decided_at     timestamptz not null default now(),
  constraint approval_needs_viewing check (decision <> 'approved' or seen_by_editor)
);
create index resource_decisions_resource_idx on public.resource_decisions (resource_id, id desc);
comment on table public.resource_decisions is 'Every editorial decision on a resource, with its reason. The newest row sets the resource''s state.';
comment on column public.resource_decisions.seen_by_editor is 'The editor''s statement that they watched or read the resource. An approval cannot be recorded without it.';
comment on column public.resource_decisions.decision is 'pending here means the editor sent the resource back to the queue.';

-- A new decision sets the state of its resource. Whoever writes the row, the person it
-- names must be an active editor: the access rules say the same for the website, and this
-- says it for every other way into the database.
create or replace function public.apply_resource_decision() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p
                  where p.id = new.decided_by and p.is_active and p.role >= 'editor'::public.staff_role) then
    raise exception 'only an editor can decide on a resource' using errcode = '42501';
  end if;
  update public.external_resources
     set review_state = new.decision, reviewed_by = new.decided_by, reviewed_at = new.decided_at
   where id = new.resource_id;
  return new;
end $$;
create trigger apply_resource_decision after insert on public.resource_decisions
  for each row execute function public.apply_resource_decision();

-- The state of a resource must always equal its newest decision. This holds for every
-- writer, including an import run from the SQL editor: a row cannot arrive approved,
-- and its state cannot be changed without a decision that names a signed-in editor.
create or replace function public.check_resource_decision() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  last_decision public.resource_review_state;
  last_editor   uuid;
begin
  select d.decision, d.decided_by into last_decision, last_editor
    from public.resource_decisions d
   where d.resource_id = new.id
   order by d.id desc
   limit 1;
  if not found then
    if new.review_state <> 'pending' or new.reviewed_by is not null or new.reviewed_at is not null then
      raise exception 'a resource stays pending until an editor records a decision' using errcode = '23514';
    end if;
  elsif new.review_state is distinct from last_decision or new.reviewed_by is distinct from last_editor then
    raise exception 'the state of a resource changes only by recording a decision' using errcode = '23514';
  end if;
  return null;
end $$;
create trigger check_resource_decision after insert or update on public.external_resources
  for each row execute function public.check_resource_decision();

create trigger set_updated_at before update on public.external_resources
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.resource_notes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Change log
-- ---------------------------------------------------------------------------
-- The same function as before, with one addition: a row that has no id of its own
-- (resource_notes) is labelled by its resource.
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
    coalesce(j ->> 'id', j ->> 'key', j ->> 'claim_id', j ->> 'site_id', j ->> 'resource_id'),
    tg_op, j_old, j_new,
    (select auth.uid()),
    coalesce(nullif(current_setting('role', true), 'none'), session_user)
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['external_resources', 'site_resources', 'resource_notes', 'resource_decisions'] loop
    execute format('create trigger audit_row after insert or update or delete on public.%I for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 6. Access rules
-- ---------------------------------------------------------------------------
-- A researcher may work on a resource until it is approved. After that only an editor may.
create or replace function public.can_edit_resource(p_resource uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_role('editor'::public.staff_role)
      or (public.has_role('researcher'::public.staff_role)
          and exists (select 1 from public.external_resources r
                       where r.id = p_resource and r.review_state <> 'approved'))
$$;

-- A resource is public only beside a record the public can already see. A function is
-- used because the policy on links reads resources, and a policy on resources that read
-- links back would go round in a circle.
create or replace function public.resource_has_public_site(p_resource uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.site_resources sr
      join public.sacred_sites s on s.id = sr.site_id
     where sr.resource_id = p_resource
       and public.site_is_public(s.status, s.sensitivity))
$$;

do $$
declare t text;
begin
  foreach t in array array['external_resources', 'site_resources', 'resource_notes', 'resource_decisions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Resources: the public reads a row that is approved, unrestricted and linked to a visible record.
-- Staff read all.
create policy resources_read on public.external_resources for select to anon, authenticated
  using ((review_state = 'approved' and sensitivity = 'public' and public.resource_has_public_site(id))
         or (select public.is_staff()));
create policy resources_insert on public.external_resources for insert to authenticated
  with check ((select public.has_role('researcher')));
create policy resources_update on public.external_resources for update to authenticated
  using (public.can_edit_resource(id)) with check ((select public.has_role('researcher')));
create policy resources_delete on public.external_resources for delete to authenticated
  using ((select public.has_role('admin')));
grant select on public.external_resources to anon, authenticated;
grant delete on public.external_resources to authenticated;
-- Staff may write the descriptive columns. The state columns are written only by a decision.
grant insert (kind, url, provider, provider_ref, title, title_language, creator_name, creator_url, publisher_name,
              publisher_type, published_on, published_precision, language_codes, duration_seconds, nature, topics,
              embed_allowed, licence, sensitivity, source_id, origin, checked_on)
  on public.external_resources to authenticated;
grant update (kind, url, provider, provider_ref, title, title_language, creator_name, creator_url, publisher_name,
              publisher_type, published_on, published_precision, language_codes, duration_seconds, nature, topics,
              embed_allowed, licence, sensitivity, source_id, origin, checked_on)
  on public.external_resources to authenticated;

-- Links: visible exactly when both the resource and the record are visible.
create policy site_resources_read on public.site_resources for select to anon, authenticated
  using (exists (select 1 from public.external_resources r where r.id = resource_id)
     and exists (select 1 from public.sacred_sites s where s.id = site_id));
create policy site_resources_insert on public.site_resources for insert to authenticated
  with check (public.can_edit_resource(resource_id));
create policy site_resources_update on public.site_resources for update to authenticated
  using (public.can_edit_resource(resource_id)) with check (public.can_edit_resource(resource_id));
create policy site_resources_delete on public.site_resources for delete to authenticated
  using (public.can_edit_resource(resource_id));
grant select on public.site_resources to anon, authenticated;
grant insert (site_id, resource_id, relevance, sort_order), update (relevance, sort_order), delete
  on public.site_resources to authenticated;

-- Working notes: staff only.
create policy resource_notes_read on public.resource_notes for select to authenticated
  using ((select public.is_staff()));
create policy resource_notes_insert on public.resource_notes for insert to authenticated
  with check (public.can_edit_resource(resource_id));
create policy resource_notes_update on public.resource_notes for update to authenticated
  using (public.can_edit_resource(resource_id)) with check (public.can_edit_resource(resource_id));
grant select on public.resource_notes to authenticated;
grant insert (resource_id, claims_to_check, claims_support, content_seen, rights_note, sensitivity_note, research_notes, found_by),
      update (claims_to_check, claims_support, content_seen, rights_note, sensitivity_note, research_notes, found_by)
  on public.resource_notes to authenticated;

-- Decisions: staff read them. Only an editor adds one, under their own name. Nobody edits or deletes one.
create policy resource_decisions_read on public.resource_decisions for select to authenticated
  using ((select public.is_staff()));
create policy resource_decisions_insert on public.resource_decisions for insert to authenticated
  with check ((select public.has_role('editor')) and decided_by = (select auth.uid()));
grant select on public.resource_decisions to authenticated;
grant insert (resource_id, decision, reason, seen_by_editor) on public.resource_decisions to authenticated;

-- Trigger functions are not callable through the API.
revoke all on function public.apply_resource_decision() from public, anon, authenticated;
revoke all on function public.check_resource_decision() from public, anon, authenticated;
