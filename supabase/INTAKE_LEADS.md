# Intake lead ingestion contract

Each website form submission should create one row in `public.intake_leads`.
The form integration or n8n workflow must resolve the destination workspace
before inserting data; never let a browser choose an arbitrary `team_id`.

```json
{
  "team_id": "<destination team UUID>",
  "name": "Example lead",
  "phone_number": "+212...",
  "email": "lead@example.com",
  "specialty": "Dentistry",
  "practice_status": "Open",
  "other_fields": { "message": "Please contact me" },
  "form_label": "Contact form",
  "form_url": "https://example.com/contact",
  "platform": "facebook"
}
```

`other_fields` accepts any JSON object. The application renders each top-level
key/value pair independently, so additional fields may differ per form. Existing
submissions retain their complete original payload there after migration. `form_url` must
be the HTTPS or HTTP URL of the submitted form; `platform` may be values such
as `direct`, `google`, `facebook`, or an approved campaign/source name.

Apply `20261203_intake_lead_workflow.sql` and `20261204_intake_lead_fields.sql`
before deploying the corresponding application code, and update form and n8n
integrations to write the new fields at the same time. Lead stage states use
the workspace's prospect stages; notes are stored as an array like prospect notes.
