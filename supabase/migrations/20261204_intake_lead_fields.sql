-- Replace the flexible payload with commonly used lead fields. Keep a full
-- copy of each original payload in other_fields, including any unexpected
-- types or keys, so no submitted data is lost during the conversion.
alter table public.intake_leads
  add column if not exists form_label text;

alter table public.intake_leads
  add column name text,
  add column phone_number text,
  add column email text,
  add column specialty text,
  add column practice_status text,
  add column other_fields jsonb not null default '{}'::jsonb
    check (jsonb_typeof(other_fields) = 'object');

update public.intake_leads
set name = form_payload ->> 'name',
    phone_number = coalesce(form_payload ->> 'phone_number', form_payload ->> 'phone', form_payload ->> 'whatsapp'),
    email = form_payload ->> 'email',
    specialty = form_payload ->> 'specialty',
    practice_status = form_payload ->> 'practice_status',
    other_fields = form_payload;

alter table public.intake_leads drop column form_payload;

create index if not exists intake_leads_other_fields_idx
  on public.intake_leads using gin (other_fields);
