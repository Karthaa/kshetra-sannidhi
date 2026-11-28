-- 0005_contributions.sql
-- Contributions: a reference number the sender can quote, the guided path they chose,
-- a recorded rights statement for photographs, a limit on how fast the queue can fill,
-- and a privacy fix so the change log never copies a sender's name or email.
--
-- Safe to run more than once. Nothing here changes a record or publishes anything.

-- ---------------------------------------------------------------------------
-- 1. Change log: never copy a sender's name or email
-- ---------------------------------------------------------------------------
-- This comes first, so the backfill further down is logged without them.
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
    coalesce(j ->> 'id', j ->> 'key', j ->> 'claim_id', j ->> 'site_id'),
    tg_op, j_old, j_new,
    (select auth.uid()),
    coalesce(nullif(current_setting('role', true), 'none'), session_user)
  );
  return coalesce(new, old);
end $$;

-- Remove what earlier log rows already copied.
update public.audit_log
   set old_data = old_data - 'submitter_name' - 'submitter_email',
       new_data = new_data - 'submitter_name' - 'submitter_email'
 where table_name = 'submissions'
   and (old_data ?| array['submitter_name', 'submitter_email'] or new_data ?| array['submitter_name', 'submitter_email']);

-- ---------------------------------------------------------------------------
-- 2. New columns: the guided path, the rights statement, the reference number
-- ---------------------------------------------------------------------------
alter table public.submissions add column if not exists topic text;
alter table public.submissions add column if not exists rights_confirmed boolean not null default false;
alter table public.submissions add column if not exists reference text;

comment on column public.submissions.topic is 'The guided path the sender chose on the form. kind stays the broad moderation category.';
comment on column public.submissions.rights_confirmed is 'The sender stated that they may share the photograph they are offering. A statement, not proof.';
comment on column public.submissions.reference is 'Reference number shown to the sender, for example KS-3F9A0-7C21B. It identifies the submission and gives no access to it.';

-- Ten random hexadecimal characters: about a million million possibilities.
create or replace function public.new_submission_reference() returns text
language sql volatile set search_path = '' as $$
  select 'KS-' || upper(substr(h, 1, 5)) || '-' || upper(substr(h, 6, 5))
  from (select replace(gen_random_uuid()::text, '-', '') as h) x
$$;
revoke all on function public.new_submission_reference() from public, anon, authenticated;

update public.submissions set reference = public.new_submission_reference() where reference is null;
alter table public.submissions alter column reference set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'submissions_reference_format') then
    alter table public.submissions add constraint submissions_reference_format check (reference ~ '^KS-[0-9A-F]{5}-[0-9A-F]{5}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'submissions_topic_known') then
    alter table public.submissions add constraint submissions_topic_known check (
      topic is null or topic in ('new_site', 'correction', 'outdated', 'new_information', 'history', 'ritual', 'story', 'source', 'image', 'other')
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'submissions_image_needs_rights') then
    alter table public.submissions add constraint submissions_image_needs_rights check (topic is distinct from 'image' or rights_confirmed);
  end if;
end $$;
create unique index if not exists submissions_reference_key on public.submissions (reference);

-- ---------------------------------------------------------------------------
-- 3. A limit on how fast the moderation queue can fill
-- ---------------------------------------------------------------------------
-- The limits live in app_settings so an administrator can change them without a migration.
insert into public.app_settings (key, value, description, is_public)
values (
  'submission_limits',
  '{"per_hour": 30, "per_day": 200, "per_sender_per_hour": 5}'::jsonb,
  'Most public submissions accepted in an hour and in a day across the whole site, and in an hour from one email address.',
  false
)
on conflict (key) do nothing;

-- Runs before every new submission, whichever way it arrives. It gives the row its
-- reference number and refuses it when the queue is filling too fast.
-- The limit is site-wide: the database cannot tell one anonymous visitor from another.
create or replace function public.guard_submission() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  lim        jsonb := coalesce((select value from public.app_settings where key = 'submission_limits'), '{}'::jsonb);
  per_hour   int := coalesce((lim ->> 'per_hour')::int, 30);
  per_day    int := coalesce((lim ->> 'per_day')::int, 200);
  per_sender int := coalesce((lim ->> 'per_sender_per_hour')::int, 5);
begin
  if new.reference is null then
    new.reference := public.new_submission_reference();
  end if;
  if (select public.is_staff()) then
    return new;
  end if;
  if (select count(*) from public.submissions where created_at > now() - interval '1 hour') >= per_hour
     or (select count(*) from public.submissions where created_at > now() - interval '1 day') >= per_day then
    raise exception 'rate_limited: too many contributions have arrived recently' using errcode = 'PT429';
  end if;
  if new.submitter_email is not null
     and (select count(*) from public.submissions
           where lower(submitter_email) = lower(new.submitter_email) and created_at > now() - interval '1 hour') >= per_sender then
    raise exception 'rate_limited: too many contributions from one sender' using errcode = 'PT429';
  end if;
  return new;
end $$;
revoke all on function public.guard_submission() from public, anon, authenticated;

drop trigger if exists guard_submission on public.submissions;
create trigger guard_submission before insert on public.submissions
  for each row execute function public.guard_submission();

-- ---------------------------------------------------------------------------
-- 4. One function for the public form: store the submission, return its reference
-- ---------------------------------------------------------------------------
-- The public role may insert a submission but may never read one back, so the form
-- could not learn the reference from a plain insert. This function sets only the
-- columns a sender may supply; status and moderator fields keep their defaults.
create or replace function public.submit_contribution(
  p_topic            text,
  p_message          text,
  p_site_id          uuid default null,
  p_subject          text default null,
  p_evidence_url     text default null,
  p_evidence_note    text default null,
  p_language_code    text default 'en',
  p_submitter_name   text default null,
  p_submitter_email  text default null,
  p_rights_confirmed boolean default false
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_kind text := case p_topic
    when 'new_site' then 'new_site'
    when 'correction' then 'correction'
    when 'outdated' then 'correction'
    when 'image' then 'image'
    when 'other' then 'other'
    when 'new_information' then 'new_information'
    when 'history' then 'new_information'
    when 'ritual' then 'new_information'
    when 'story' then 'new_information'
    when 'source' then 'new_information'
  end;
  v_ref text;
begin
  if v_kind is null then
    raise exception 'unknown topic' using errcode = '22023';
  end if;
  for attempt in 1..5 loop
    v_ref := public.new_submission_reference();
    begin
      insert into public.submissions (
        kind, topic, rights_confirmed, site_id, subject, message, evidence_url, evidence_note,
        language_code, submitter_name, submitter_email, reference
      ) values (
        v_kind, p_topic, coalesce(p_rights_confirmed, false), p_site_id, nullif(btrim(p_subject), ''), p_message,
        nullif(btrim(p_evidence_url), ''), nullif(btrim(p_evidence_note), ''),
        case when p_language_code = 'ml' then 'ml' else 'en' end,
        nullif(btrim(p_submitter_name), ''), nullif(btrim(p_submitter_email), ''), v_ref
      );
      return v_ref;
    exception when unique_violation then
      null; -- that reference is taken; try another
    end;
  end loop;
  raise exception 'could not allocate a reference';
end $$;
revoke all on function public.submit_contribution(text, text, uuid, text, text, text, text, text, text, boolean) from public;
grant execute on function public.submit_contribution(text, text, uuid, text, text, text, text, text, text, boolean) to anon, authenticated;

-- A plain insert stays possible for the public role, with the path and the rights statement
-- added to the columns it may set. It can never set the reference, the status or a moderator field.
grant insert (topic, rights_confirmed) on public.submissions to anon, authenticated;
