-- Lead stages use the workspace's existing teams.stage_definitions IDs,
-- just like prospect_workflows.stage_states. A missing key is unstarted.
-- Notes use the prospect note format: an array of objects with id, text,
-- created_at and created_by (and optionally updated_at).
-- form_label is managed separately and is intentionally left untouched.
alter table public.intake_leads
  add column if not exists stage_states jsonb not null default '{}'::jsonb,
  add column if not exists notes jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.intake_leads'::regclass
      and conname = 'intake_leads_stage_states_is_object'
  ) then
    alter table public.intake_leads
      add constraint intake_leads_stage_states_is_object
      check (jsonb_typeof(stage_states) = 'object');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.intake_leads'::regclass
      and conname = 'intake_leads_notes_is_array'
  ) then
    alter table public.intake_leads
      add constraint intake_leads_notes_is_array
      check (jsonb_typeof(notes) = 'array');
  end if;
end;
$$;

create index if not exists intake_leads_stage_states_idx
  on public.intake_leads using gin (stage_states);
