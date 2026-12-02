-- Queue CliniqPro profile removals without deleting the prospect registry record.
-- A downstream, approved CliniqPro deletion process can consume pending rows.
create table if not exists public.cliniqpro_profile_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null unique references public.prospects(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete restrict,
  cliniqpro_url text not null check (char_length(trim(cliniqpro_url)) between 1 and 2000),
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'cancelled', 'failed')),
  requested_by uuid not null references auth.users(id) on delete restrict,
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  failure_reason text
);

create index if not exists cliniqpro_profile_deletion_requests_team_status_idx
  on public.cliniqpro_profile_deletion_requests (team_id, status, requested_at desc);

alter table public.cliniqpro_profile_deletion_requests enable row level security;
revoke all on table public.cliniqpro_profile_deletion_requests from anon, authenticated;
