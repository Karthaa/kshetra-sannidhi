-- Undoes 0007_external_resources.sql.
-- It removes the four resource tables and everything stored in them. No other table changes.
-- Rows already written to the change log about those tables are kept as history.

drop table if exists public.resource_decisions;
drop table if exists public.resource_notes;
drop table if exists public.site_resources;
drop table if exists public.external_resources;
drop function if exists public.apply_resource_decision();
drop function if exists public.check_resource_decision();
drop function if exists public.can_edit_resource(uuid);
drop function if exists public.resource_has_public_site(uuid);
drop type if exists public.resource_review_state;

-- The change log function as it was after 0005_contributions.sql.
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
