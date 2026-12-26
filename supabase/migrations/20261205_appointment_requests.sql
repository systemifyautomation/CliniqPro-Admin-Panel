-- Keep existing rows, columns, permissions and policies intact.
do $$
begin
  if to_regclass('public.appointment_requests') is null then
    create table public.appointment_requests (
      id uuid primary key default gen_random_uuid(),
      submitted_at timestamptz not null default now(),
      patient_full_name text not null,
      patient_phone_e164 text not null,
      patient_phone_country_code text,
      patient_phone_national_number text,
      preferred_datetime timestamptz,
      requested_services text[] not null default '{}'::text[],
      patient_message text,
      practice_id text not null,
      practice_name text not null,
      practice_city text,
      practice_specialty text,
      practice_url text,
      created_at timestamptz not null default now(),
      team_id uuid references public.teams(id) on delete restrict
    );
    alter table public.appointment_requests enable row level security;
    revoke all on table public.appointment_requests from anon, authenticated;
  end if;
end;
$$;

-- Unassigned rows remain invisible until assigned to the right workspace.
create index if not exists appointment_requests_team_submitted_idx
  on public.appointment_requests (team_id, submitted_at desc, id);
