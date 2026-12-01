-- Store an ordered history of notes for each prospect workflow.
-- Existing single-text notes are preserved as the first array entry.
alter table public.prospect_workflows
  alter column notes type jsonb
  using case
    when notes is null or btrim(notes) = '' then '[]'::jsonb
    else jsonb_build_array(jsonb_build_object('id', 'legacy-note', 'text', notes))
  end,
  alter column notes set default '[]'::jsonb,
  alter column notes set not null;

alter table public.prospect_workflows
  drop constraint if exists prospect_workflows_notes_is_array;

alter table public.prospect_workflows
  add constraint prospect_workflows_notes_is_array
  check (jsonb_typeof(notes) = 'array');
