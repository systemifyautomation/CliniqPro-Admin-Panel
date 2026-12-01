-- Run after the team workspace, team-scoped prospects, and authentication
-- activity-log migrations. One row represents one user-initiated scrape.
create table if not exists public.scrape_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete restrict,
  requested_by uuid not null references auth.users(id) on delete restrict,
  country text not null check (char_length(trim(country)) between 1 and 80),
  city text not null check (char_length(trim(city)) between 1 and 120),
  keywords jsonb not null check (jsonb_typeof(keywords) = 'array' and jsonb_array_length(keywords) between 1 and 20),
  status text not null default 'launched' check (status in ('launched', 'accepted', 'webhook_failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists scrape_requests_team_user_created_idx
  on public.scrape_requests (team_id, requested_by, created_at desc);

-- A prospect can be traced to exactly the scrape that produced it. n8n must
-- write the same scrape_request_id it received from the Worker.
alter table public.prospects
  add column if not exists scrape_request_id uuid references public.scrape_requests(id) on delete restrict;

create index if not exists prospects_scrape_request_idx
  on public.prospects (scrape_request_id, created_at desc)
  where scrape_request_id is not null;

-- Auth activity logs already have user_id in fresh installations. Keep this
-- idempotent for older installations and add the workspace/run relationships.
alter table public."Logs"
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists team_id uuid references public.teams(id) on delete set null,
  add column if not exists scrape_request_id uuid references public.scrape_requests(id) on delete set null;

create index if not exists logs_team_created_idx on public."Logs" (team_id, created_at desc) where team_id is not null;
create index if not exists logs_user_created_idx on public."Logs" (user_id, created_at desc) where user_id is not null;
create index if not exists logs_scrape_request_idx on public."Logs" (scrape_request_id, created_at desc) where scrape_request_id is not null;

-- Extend the original authentication-only event constraint without assuming
-- PostgreSQL's generated name for it.
do $$
declare
  existing_constraint text;
begin
  select c.conname into existing_constraint
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'public'
    and t.relname = 'Logs'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%event%'
  limit 1;

  if existing_constraint is not null then
    execute format('alter table public."Logs" drop constraint %I', existing_constraint);
  end if;
end;
$$;

alter table public."Logs"
  add constraint logs_event_check
  check (event in ('sign_in', 'sign_up', 'callback', 'scrape_launched'));

alter table public.scrape_requests enable row level security;
revoke all on table public.scrape_requests from anon, authenticated;
