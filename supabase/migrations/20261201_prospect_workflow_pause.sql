-- A pause is workflow state, not a separate sales stage. It preserves the
-- prospect's completed stages and can be reversed at any time.
alter table public.prospect_workflows
  add column if not exists is_paused boolean not null default false,
  add column if not exists paused_at timestamptz;

alter table public.prospect_workflows
  drop constraint if exists prospect_workflows_pause_timestamp_check;

alter table public.prospect_workflows
  add constraint prospect_workflows_pause_timestamp_check
  check ((is_paused and paused_at is not null) or (not is_paused and paused_at is null));

create index if not exists prospect_workflows_team_paused_idx
  on public.prospect_workflows (team_id, is_paused)
  where is_paused;
