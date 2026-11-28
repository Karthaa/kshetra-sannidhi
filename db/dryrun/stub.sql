-- What Supabase provides and a plain PostgreSQL does not: the two API roles,
-- the auth schema, and auth.uid() reading the signed-in user from the request.
create role anon nologin;
create role authenticated nologin;
create schema extensions;
create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public, extensions to anon, authenticated;
