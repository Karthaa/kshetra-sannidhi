-- Rollback for 0009_data_foundation.sql. Removes everything 0009 added and nothing else.
-- Any festival dates, hours, facts, taluks or licence notes entered after 0009 are lost,
-- so export them first (the change log keeps a copy of each row in audit_log).
begin;
drop view if exists public.record_coverage;
drop view if exists public.review_due;
drop table if exists public.visitor_facts;
drop table if exists public.visiting_hours;
drop table if exists public.festival_occurrences;
drop function if exists public.check_backing_claim();
drop function if exists public.check_occurrence();
drop type if exists public.occurrence_basis;
drop type if exists public.occurrence_status;
alter table public.site_locations drop column if exists point_kind;
alter table public.sacred_sites
  drop constraint if exists address_needs_statement,
  drop column if exists address_claim_id,
  drop column if exists postal_address_local,
  drop column if exists postal_address,
  drop column if exists local_body_id,
  drop column if exists taluk_id;
drop table if exists public.admin_areas;
alter table public.claims drop column if exists next_review_on;
alter table public.claim_evidence drop column if exists last_checked_on;
alter table public.sources
  drop column if exists check_interval_days,
  drop column if exists last_checked_on,
  drop column if exists terms_checked_on,
  drop column if exists commercial_reuse,
  drop column if exists attribution_text,
  drop column if exists licence_url,
  drop column if exists licence_name;
drop type if exists public.reuse_permission;
commit;
