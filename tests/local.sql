-- Minimal auth fixtures for tests/run_server.py in its own temporary cluster.
create role anon;
create role authenticated;
create schema auth;
grant usage on schema public,auth to authenticated,anon;
alter default privileges in schema public grant all on tables to authenticated,anon;
create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$
  select (current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid
$$;
insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222'), ('33333333-3333-4333-8333-333333333333');
