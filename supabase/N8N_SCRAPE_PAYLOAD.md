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
  "max_places": 1000,
  "team_id": "<active team UUID>",
  "profile_id": "<authenticated profile UUID>",
  "scrape_request_id": "<app-created scrape request UUID>"
}
```

The Worker must derive `team_id` from the authenticated user’s active team and
`profile_id` from the authenticated session. Do not accept either identifier
from the browser request.

Before calling n8n, the Worker creates `public.scrape_requests` and records a
`scrape_launched` activity in `public."Logs"`. n8n must preserve the received
`scrape_request_id` on every inserted prospect.

For each n8n record written to `public.prospects`, set `team_id` to the request
team, `created_by` / `updated_by` to the request profile ID, and
`scrape_request_id` to the received request UUID. The new `location` column
expects a JSON object, not a serialized string:

```json
{ "lat": 35.5800254, "lng": -5.3536951 }
```

Both coordinates are required when `location` is present. Latitude must be
between -90 and 90; longitude must be between -180 and 180.

The Scrapes page checks Supabase every 10 seconds for up to 15 minutes after a
request. For results to appear in the exact run that started them, n8n must
preserve `created_by: profile_id` and `scrape_request_id` on every inserted
prospect.
