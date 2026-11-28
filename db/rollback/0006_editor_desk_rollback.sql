-- Undoes 0006_editor_desk.sql. It changes no row.
-- After this, a signed-in reviewer can again change every column of a submission.

drop trigger if exists stamp_submission_handling on public.submissions;
drop function if exists public.stamp_submission_handling();
alter table public.submissions drop constraint if exists submissions_note_length;
revoke update on public.submissions from authenticated;
grant update on public.submissions to authenticated;
