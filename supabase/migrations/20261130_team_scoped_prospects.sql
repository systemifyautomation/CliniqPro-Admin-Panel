-- Run after the profiles, team workspaces, and prospect workflows migrations.
-- A prospect belongs to exactly one workspace. User references preserve the
-- audit trail without exposing the table to browser roles.
alter table public.prospects
  add column if not exists team_id uuid references public.teams(id) on delete restrict,
  add column if not exists created_by uuid references auth.users(id) on delete set null,
  add column if not exists updated_by uuid references auth.users(id) on delete set null;

-- Existing data has no trustworthy ownership metadata. If this installation
-- has exactly one workspace, safely assign legacy prospects to it. With more
-- than one workspace, leave legacy rows unassigned for an administrator to
-- explicitly allocate instead of accidentally exposing them to a wrong team.
do $$
declare
  workspace_count integer;
  only_team_id uuid;
  only_owner_id uuid;
begin
  select count(*) into workspace_count from public.teams;
  if workspace_count = 1 then
    select id, created_by into only_team_id, only_owner_id from public.teams limit 1;
    update public.prospects
    set team_id = coalesce(team_id, only_team_id),
        created_by = coalesce(created_by, only_owner_id),
        updated_by = coalesce(updated_by, only_owner_id)
    where team_id is null;
  end if;
end;
$$;

create index if not exists prospects_team_id_idx on public.prospects (team_id, business_name);
create index if not exists prospects_team_created_by_idx on public.prospects (team_id, created_by) where created_by is not null;

alter table public.prospects
  add constraint prospects_workspace_owner_required
  check (team_id is not null and created_by is not null) not valid;

alter table public.prospect_workflows
  add column if not exists team_id uuid references public.teams(id) on delete restrict;

update public.prospect_workflows workflow
set team_id = practice.team_id
from public.prospects practice
where practice.practice_id = workflow.practice_id
  and workflow.team_id is null;

create index if not exists prospect_workflows_team_id_idx on public.prospect_workflows (team_id, status);

alter table public.prospect_workflows
  add constraint prospect_workflows_workspace_required
  check (team_id is not null) not valid;

alter table public.prospects enable row level security;
revoke all on table public.prospects from anon, authenticated;
