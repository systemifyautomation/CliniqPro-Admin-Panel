create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  stage_definitions jsonb not null default '[]'::jsonb check (jsonb_typeof(stage_definitions) = 'array'),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  profile_id uuid not null references public."Profiles"(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (team_id, profile_id)
);

create table if not exists public.team_invitations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  email text not null check (email = lower(trim(email))),
  role text not null default 'member' check (role in ('admin', 'member')),
  invited_by uuid not null references auth.users(id) on delete restrict,
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  revoked_at timestamptz,
  unique (team_id, email)
);

alter table public."Profiles" add column if not exists active_team_id uuid references public.teams(id) on delete set null;
create index if not exists team_members_profile_idx on public.team_members (profile_id);
create index if not exists team_invitations_email_idx on public.team_invitations (email) where accepted_at is null and revoked_at is null;
create index if not exists profiles_active_team_idx on public."Profiles" (active_team_id) where active_team_id is not null;

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_invitations enable row level security;
revoke all on public.teams, public.team_members, public.team_invitations from anon, authenticated;
