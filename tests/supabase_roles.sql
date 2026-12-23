-- For tests only. Sets up an empty database the way a new Supabase project has it: the role that runs your SQL is not a
-- superuser, Auth's tables belong to another role, and new objects in public are open to the API roles until you close them.
create schema extensions;
create extension if not exists pgcrypto schema extensions;
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create role supabase_auth_admin nologin noinherit createrole;
create role project_owner nologin nosuperuser createdb createrole bypassrls;   -- called "postgres" on Supabase
grant anon, authenticated, service_role to project_owner;

do $$ begin execute format('grant create, connect, temporary on database %I to project_owner', current_database()); end $$;
grant usage, create on schema public to project_owner;
grant usage on schema public, extensions to anon, authenticated, service_role, project_owner;
alter default privileges for role project_owner in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role project_owner in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges for role project_owner in schema public grant all on sequences to anon, authenticated, service_role;

create schema auth authorization supabase_auth_admin;
grant usage on schema auth to anon, authenticated, service_role, project_owner;
set role supabase_auth_admin;
create table auth.users (
  instance_id uuid,
  id uuid not null primary key,
  aud varchar(255), role varchar(255), email varchar(255), encrypted_password varchar(255),
  email_confirmed_at timestamptz, last_sign_in_at timestamptz,
  raw_app_meta_data jsonb, raw_user_meta_data jsonb,
  created_at timestamptz, updated_at timestamptz,
  is_sso_user boolean not null default false,
  is_anonymous boolean not null default false
);
create unique index users_email_partial_key on auth.users (email) where is_sso_user = false;
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid
$$;
grant all on all tables in schema auth to project_owner;
reset role;
