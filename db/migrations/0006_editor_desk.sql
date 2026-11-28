-- 0006_editor_desk.sql
-- Editor's desk, part one: a moderator records a decision on a public submission
-- and can change nothing else about it.
--
-- Before this, any signed-in reviewer could change every column of a submission,
-- including the sender's own words. After it, a reviewer can set only the status
-- and the moderator's note, and the database stamps who decided and when.
--
-- Safe to run more than once. It changes no row and publishes nothing.
-- To undo: db/rollback/0006_editor_desk_rollback.sql

-- ---------------------------------------------------------------------------
-- 1. A moderator may set the status and the note, and no other column
-- ---------------------------------------------------------------------------
-- Revoking the table-wide right also clears any column rights, so the grant comes second.
revoke update on public.submissions from authenticated;
grant update (status, moderator_note) on public.submissions to authenticated;

-- ---------------------------------------------------------------------------
-- 2. The note has a length limit, like every other free-text field
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'submissions_note_length') then
    alter table public.submissions add constraint submissions_note_length
      check (moderator_note is null or length(moderator_note) <= 2000);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Who decided, and when, is recorded by the database and never by the browser
-- ---------------------------------------------------------------------------
create or replace function public.stamp_submission_handling() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status or new.moderator_note is distinct from old.moderator_note then
    new.handled_by := coalesce((select auth.uid()), new.handled_by);
    new.handled_at := now();
  end if;
  return new;
end $$;
revoke all on function public.stamp_submission_handling() from public, anon, authenticated;

drop trigger if exists stamp_submission_handling on public.submissions;
create trigger stamp_submission_handling before update on public.submissions
  for each row execute function public.stamp_submission_handling();

comment on column public.submissions.handled_by is 'The moderator who last changed the status or the note. Set by the database.';
comment on column public.submissions.handled_at is 'When the status or the note last changed. Set by the database.';
