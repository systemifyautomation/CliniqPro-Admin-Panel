-- Workspace-owned defaults used by the Clients area. Keeping this as one JSON
-- object lets the app evolve invoice and payment preferences without changing
-- individual client records.
alter table public.teams
  add column if not exists client_settings jsonb not null default jsonb_build_object(
    'stages', jsonb_build_array('Onboarding', 'Active', 'Paused', 'Completed'),
    'currency', 'MAD',
    'paymentTermsDays', 30,
    'invoiceTemplate', jsonb_build_object(
      'prefix', 'INV',
      'dueNote', 'Payment is due within 30 days.',
      'footer', 'Thank you for your business.'
    )
  );

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.teams'::regclass
      and conname = 'teams_client_settings_is_object'
  ) then
    alter table public.teams
      add constraint teams_client_settings_is_object
      check (jsonb_typeof(client_settings) = 'object');
  end if;
end;
$$;
