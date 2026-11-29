-- Staging patch after 0009 (29 November 2026): Supabase's default privileges had given the
-- anonymous role select on the two new staff views. The views already return no rows to
-- anyone who is not staff, but the grant should not exist. The migration file now has the
-- same revoke, so a fresh database gets it from 0009 itself.
revoke all on public.review_due, public.record_coverage from anon, authenticated;
grant select on public.review_due, public.record_coverage to authenticated;
