# n8n scrape request contract

The admin Worker is the only service that may call the n8n webhook. The
browser must never receive the webhook URL or secret.

Once source, consent, rate-limit, and destination rules are approved, a scrape
request should use this JSON shape:

```json
{
  "country": "Morocco",
  "city": "Tangier",
  "keywords": ["dentist", "orthodontist"],
  "team_id": "<active team UUID>",
  "profile_id": "<authenticated profile UUID>"
}
```

The Worker must derive `team_id` from the authenticated user’s active team and
`profile_id` from the authenticated session. Do not accept either identifier
from the browser request.

For each n8n record written to `public.prospects`, set `team_id` to the request
team and set `created_by` / `updated_by` to the request profile ID. The new
`location` column expects a JSON object, not a serialized string:

```json
{ "lat": 35.5800254, "lng": -5.3536951 }
```

Both coordinates are required when `location` is present. Latitude must be
between -90 and 90; longitude must be between -180 and 180.
