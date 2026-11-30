create table if not exists public."Logs" (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text,
  user_id uuid references auth.users(id) on delete set null,
  event text not null check (event in ('sign_in', 'sign_up', 'callback')),
  outcome text not null check (outcome in ('sent', 'success', 'failed', 'blocked')),
  reason text,
  ip_address inet,
  user_agent text,
  country text,
  request_id text
);

alter table public."Logs"
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists email text,
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists event text,
  add column if not exists outcome text,
  add column if not exists reason text,
  add column if not exists ip_address inet,
  add column if not exists user_agent text,
  add column if not exists country text,
  add column if not exists request_id text;

create index if not exists logs_created_at_idx on public."Logs" (created_at desc);
create index if not exists logs_email_idx on public."Logs" (email, created_at desc);
create index if not exists logs_ip_address_idx on public."Logs" (ip_address, created_at desc);

alter table public."Logs" enable row level security;
revoke all on table public."Logs" from anon, authenticated;

create or replace function public.auth_user_exists(candidate_email text)
returns boolean
language sql
security definer
set search_path = pg_catalog, auth
as $$
  select exists (
    select 1
    from auth.users
    where lower(email) = lower(candidate_email)
  );
$$;

revoke all on function public.auth_user_exists(text) from public, anon, authenticated;
grant execute on function public.auth_user_exists(text) to service_role;
