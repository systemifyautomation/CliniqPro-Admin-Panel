-- Client operations are kept separate from prospects so sales-stage data does
-- not get mixed with delivery, payment, and retention records.
-- Run this migration after the existing team and prospect migrations.

-- Allows a client to reference a prospect while enforcing that both records
-- belong to the same team. Existing prospects with a NULL team_id remain valid.
alter table public.prospects
  add constraint prospects_team_id_id_unique unique (team_id, id);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete restrict,
  prospect_id uuid,
  name text not null check (char_length(trim(name)) between 1 and 240),
  status text not null default 'active' check (status in ('onboarding', 'active', 'paused', 'completed', 'cancelled')),
  contact_email text,
  contact_phone text,
  notes text,
  billing_notes text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clients_team_id_id_unique unique (team_id, id),
  constraint clients_team_prospect_unique unique (team_id, prospect_id),
  constraint clients_same_team_prospect_foreign_key
    foreign key (team_id, prospect_id)
    references public.prospects(team_id, id)
    on delete restrict
);

create table if not exists public.client_payments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  client_id uuid not null,
  amount numeric(12, 2) not null check (amount >= 0),
  currency char(3) not null default 'MAD' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending' check (status in ('draft', 'pending', 'paid', 'overdue', 'void', 'refunded')),
  due_at date,
  paid_at timestamptz,
  payment_reference text,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_payments_same_team_client_foreign_key
    foreign key (team_id, client_id)
    references public.clients(team_id, id)
    on delete cascade
);

create table if not exists public.client_follow_ups (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  client_id uuid not null,
  status text not null default 'pending' check (status in ('pending', 'completed', 'cancelled')),
  channel text not null default 'other' check (channel in ('call', 'email', 'whatsapp', 'meeting', 'other')),
  scheduled_for timestamptz not null,
  completed_at timestamptz,
  assigned_to uuid references auth.users(id) on delete set null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_follow_ups_same_team_client_foreign_key
    foreign key (team_id, client_id)
    references public.clients(team_id, id)
    on delete cascade
);

create table if not exists public.client_deliverables (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  client_id uuid not null,
  title text not null check (char_length(trim(title)) between 1 and 240),
  description text,
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'awaiting_client', 'delivered', 'cancelled')),
  due_at date,
  delivered_at timestamptz,
  assigned_to uuid references auth.users(id) on delete set null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_deliverables_same_team_client_foreign_key
    foreign key (team_id, client_id)
    references public.clients(team_id, id)
    on delete cascade
);

create index if not exists clients_team_status_idx on public.clients (team_id, status);
create index if not exists client_payments_team_client_status_idx on public.client_payments (team_id, client_id, status);
create index if not exists client_follow_ups_team_schedule_idx on public.client_follow_ups (team_id, scheduled_for) where status = 'pending';
create index if not exists client_deliverables_team_client_status_idx on public.client_deliverables (team_id, client_id, status);

create or replace function public.set_client_operation_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger clients_set_updated_at
before update on public.clients
for each row execute function public.set_client_operation_updated_at();

create trigger client_payments_set_updated_at
before update on public.client_payments
for each row execute function public.set_client_operation_updated_at();

create trigger client_follow_ups_set_updated_at
before update on public.client_follow_ups
for each row execute function public.set_client_operation_updated_at();

create trigger client_deliverables_set_updated_at
before update on public.client_deliverables
for each row execute function public.set_client_operation_updated_at();

-- All application data access is made through the authenticated Worker.
alter table public.clients enable row level security;
alter table public.client_payments enable row level security;
alter table public.client_follow_ups enable row level security;
alter table public.client_deliverables enable row level security;

revoke all on table public.clients, public.client_payments, public.client_follow_ups, public.client_deliverables from anon, authenticated;
