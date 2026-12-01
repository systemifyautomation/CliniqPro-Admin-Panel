-- Intake leads are append-only form submissions. Their content intentionally
-- remains flexible because each website form can have a different shape.
create table if not exists public.intake_leads (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete restrict,
  form_payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(form_payload) = 'object'),
  form_url text not null
    check (char_length(form_url) between 1 and 2048 and form_url ~* '^https?://'),
  platform text not null default 'direct'
    check (char_length(trim(platform)) between 1 and 100),
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists intake_leads_team_received_idx
  on public.intake_leads (team_id, received_at desc);
create index if not exists intake_leads_team_platform_idx
  on public.intake_leads (team_id, platform);
create index if not exists intake_leads_payload_idx
  on public.intake_leads using gin (form_payload);

-- Intake data is exposed only through the authenticated Worker.
alter table public.intake_leads enable row level security;
revoke all on table public.intake_leads from anon, authenticated;
