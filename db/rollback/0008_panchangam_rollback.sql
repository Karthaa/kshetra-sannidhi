-- Undoes 0008_panchangam.sql.
-- It removes the twelve calendar tables and everything stored in them. No other table changes.
-- Calculated rows can be regenerated from the engine; rows typed by people (almanac values,
-- comparisons, reviews) are lost, so export them first if any exist.
-- Rows already written to the change log about those tables are kept as history.

drop table if exists public.pc_reviews;
drop table if exists public.pc_comparisons;
drop table if exists public.pc_observance_dates;
drop table if exists public.pc_observance_types;
drop table if exists public.pc_published_values;
drop table if exists public.pc_editions;
drop table if exists public.pc_publications;
drop table if exists public.pc_days;
drop table if exists public.pc_spans;
drop table if exists public.pc_generation_runs;
drop table if exists public.pc_locations;
drop table if exists public.pc_conventions;
drop function if exists public.apply_pc_review();
drop function if exists public.guard_pc_state();
drop function if exists public.forbid_pc_convention_change();
drop type if exists public.pc_comparison_status;
drop type if exists public.pc_observance_status;
drop type if exists public.pc_observance_origin;
drop type if exists public.pc_licence_status;
drop type if exists public.pc_validation_status;
drop type if exists public.pc_span_kind;

-- The change log function as it was after 0007_external_resources.sql.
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
