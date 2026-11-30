-- Extends the existing case-sensitive public."Profiles" table for workspace teams.
alter table public."Profiles"
  add column if not exists display_name text,
  add column if not exists avatar_url text,
  add column if not exists team_role text not null default 'member',
  add column if not exists team_status text not null default 'invited',
  add column if not exists invited_by uuid references auth.users(id) on delete set null,
  add column if not exists invited_at timestamptz,
  add column if not exists joined_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

alter table public."Profiles"
  drop constraint if exists profiles_team_role_check,
  drop constraint if exists profiles_team_status_check;

alter table public."Profiles"
  add constraint profiles_team_role_check check (team_role in ('owner', 'admin', 'member')),
  add constraint profiles_team_status_check check (team_status in ('invited', 'active', 'disabled'));

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'Profiles' and column_name = 'id'
  ) then
    raise exception 'public."Profiles" must have an id column referencing auth.users(id) before team members can be enabled.';
  end if;
end;
$$;

create index if not exists profiles_team_status_idx on public."Profiles" (team_status);
create index if not exists profiles_team_role_idx on public."Profiles" (team_role);

alter table public."Profiles" enable row level security;
revoke all on table public."Profiles" from anon;
