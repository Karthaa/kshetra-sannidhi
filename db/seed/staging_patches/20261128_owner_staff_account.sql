-- 20261128_owner_staff_account.sql
-- Gives the project owner's staff account its role and its displayed name.
--
-- Run once on staging, AFTER the owner has created their own user in the Supabase
-- dashboard (Authentication, Users, Add user) with a password only they know. This
-- statement never sees or sets a password, and it creates no account: if there is not
-- exactly one account with the owner's address, it stops and changes nothing.
--
-- "admin" is the highest staff role: it includes everything an editor may do, and it is
-- the only role that may change other people's roles.
do $$
declare
  n int;
begin
  update public.profiles p
     set role = 'admin', display_name = 'Sreehari S Kartha', is_active = true
    from auth.users u
   where u.id = p.id and lower(u.email) = 'sreehariskartha123@gmail.com';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'expected exactly one account with the owner''s address, found %; nothing was changed', n;
  end if;
end $$;
