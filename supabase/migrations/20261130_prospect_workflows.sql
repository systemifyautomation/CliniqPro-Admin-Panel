-- One workflow record per prospect. This migration assumes the Supabase
-- Prospect table is public.prospects and its stable identifier is practice_id.
create table if not exists public.prospect_workflows (
  practice_id text primary key references public.prospects(practice_id) on delete cascade,
  status text not null default 'To contact' check (char_length(status) between 1 and 120),
  next_follow_up_at timestamptz,
  follow_up_note text,
  notes text,
  assigned_to uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists prospect_workflows_status_idx on public.prospect_workflows (status);
create index if not exists prospect_workflows_next_follow_up_at_idx on public.prospect_workflows (next_follow_up_at) where next_follow_up_at is not null;
create index if not exists prospect_workflows_assigned_to_idx on public.prospect_workflows (assigned_to) where assigned_to is not null;

create or replace function public.set_prospect_workflow_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists prospect_workflows_set_updated_at on public.prospect_workflows;
create trigger prospect_workflows_set_updated_at
before update on public.prospect_workflows
for each row execute function public.set_prospect_workflow_updated_at();

alter table public.prospect_workflows enable row level security;
revoke all on table public.prospect_workflows from anon, authenticated;
