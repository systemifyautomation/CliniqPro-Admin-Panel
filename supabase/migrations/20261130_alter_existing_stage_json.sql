-- Forward-only upgrade for databases that already ran the original workspace
-- and prospect-workflow migrations. Do not edit or re-run those migrations.
--
-- This keeps one workflow row per prospect. Stage completion is stored as a
-- JSON object keyed by the stable, server-generated stage IDs, for example:
-- { "8c3...": true, "a51...": false }. A missing key means not started.

alter table public.teams
  add column if not exists stage_definitions jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.teams'::regclass
      and conname = 'teams_stage_definitions_is_array'
  ) then
    alter table public.teams
      add constraint teams_stage_definitions_is_array
      check (jsonb_typeof(stage_definitions) = 'array');
  end if;
end;
$$;

-- Give existing teams the same initial stages the app creates for a new team.
-- Each team receives its own stable IDs so later renames do not affect history.
update public.teams
set stage_definitions = jsonb_build_array(
  jsonb_build_object('id', gen_random_uuid()::text, 'name', 'To contact'),
  jsonb_build_object('id', gen_random_uuid()::text, 'name', 'Follow-up'),
  jsonb_build_object('id', gen_random_uuid()::text, 'name', 'Replied'),
  jsonb_build_object('id', gen_random_uuid()::text, 'name', 'Demo'),
  jsonb_build_object('id', gen_random_uuid()::text, 'name', 'Client')
)
where stage_definitions = '[]'::jsonb;

alter table public.prospect_workflows
  add column if not exists stage_states jsonb not null default '{}'::jsonb,
  add column if not exists notes text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.prospect_workflows'::regclass
      and conname = 'prospect_workflows_stage_states_is_object'
  ) then
    alter table public.prospect_workflows
      add constraint prospect_workflows_stage_states_is_object
      check (jsonb_typeof(stage_states) = 'object');
  end if;
end;
$$;

-- Preserve legacy status data when upgrading. Only matching current stage
-- names are converted; an unknown old status remains intentionally unassigned
-- rather than being mapped to a wrong stage.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'prospect_workflows'
      and column_name = 'status'
  ) and exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'prospect_workflows'
      and column_name = 'team_id'
  ) then
    execute $sql$
      update public.prospect_workflows workflow
      set stage_states = coalesce((
        select jsonb_object_agg(stage.value ->> 'id', true)
        from public.teams team
        cross join lateral jsonb_array_elements(team.stage_definitions) as stage(value)
        where team.id = workflow.team_id
          and stage.value ->> 'name' = workflow.status
      ), '{}'::jsonb)
      where workflow.stage_states = '{}'::jsonb
        and nullif(trim(workflow.status), '') is not null
    $sql$;

    alter table public.prospect_workflows drop column status;
  end if;
end;
$$;

drop index if exists public.prospect_workflows_status_idx;
create index if not exists prospect_workflows_stage_states_idx
  on public.prospect_workflows using gin (stage_states);
