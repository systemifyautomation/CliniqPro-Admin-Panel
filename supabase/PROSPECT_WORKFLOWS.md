# Prospect workflows

Run [`migrations/20261130_prospect_workflows.sql`](migrations/20261130_prospect_workflows.sql) in the Supabase SQL Editor after the `public.practices` table exists.

`prospect_workflows` holds one current workflow record for each prospect:

- `practice_id` is both the primary key and a foreign key to `public.practices(practice_id)`.
- `status`, `next_follow_up_at`, `follow_up_note`, and `notes` hold the CRM state.
- `assigned_to`, `created_by`, and `updated_by` reference `auth.users(id)`.

The table is private to server-side access. Use the Worker’s server-only Supabase key; do not grant browser roles access or expose that key.
