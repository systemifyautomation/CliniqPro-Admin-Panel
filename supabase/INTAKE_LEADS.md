# Intake lead ingestion contract

Each website form submission should create one row in `public.intake_leads`.
The form integration or n8n workflow must resolve the destination workspace
before inserting data; never let a browser choose an arbitrary `team_id`.

```json
{
  "team_id": "<destination team UUID>",
  "form_payload": {
    "name": "Example lead",
    "whatsapp": "+212..."
  },
  "form_url": "https://example.com/contact",
  "platform": "facebook"
}
```

`form_payload` accepts any JSON object. The application renders each top-level
key/value pair independently, so fields may differ per form. `form_url` must
be the HTTPS or HTTP URL of the submitted form; `platform` may be values such
as `direct`, `google`, `facebook`, or an approved campaign/source name.
