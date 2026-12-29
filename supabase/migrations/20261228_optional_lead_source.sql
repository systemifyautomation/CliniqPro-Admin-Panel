-- Lead source details can be cleared when editing an incomplete lead.
alter table public.intake_leads
  alter column form_url drop not null,
  alter column platform drop not null;
