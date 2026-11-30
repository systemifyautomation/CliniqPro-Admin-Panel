# Prospect workflows

Run the migrations in this order:

1. `20261130_prospect_workflows.sql`
2. `20261130_profiles_team_members.sql`
3. `20261130_team_workspaces.sql`
4. `20261130_team_scoped_prospects.sql`

`prospect_workflows` holds one current workflow record for each prospect:

- `practice_id` is both the primary key and a foreign key to `public.prospects(practice_id)`.
- `status`, `next_follow_up_at`, `follow_up_note`, and `notes` hold the CRM state.
- `assigned_to`, `created_by`, and `updated_by` reference `auth.users(id)`.
- `team_id` mirrors the owning prospect workspace, so workflow records cannot be mixed in application queries.

`public.prospects` receives `team_id`, `created_by`, and `updated_by` in the final migration. The Worker only returns prospects belonging to the signed-in user's active team. If there is one team during migration, legacy prospects are assigned to it automatically. For multiple teams, explicitly assign every legacy row before it becomes visible to a team.

New prospect inserts must include the active workspace `team_id` and the acting Auth user's `created_by` UUID (and should set `updated_by` to the same UUID). The migration adds `NOT VALID` scope checks: they enforce this for new or edited data immediately while allowing unassigned legacy records to be allocated safely. Once every legacy record has been assigned, validate the constraints in the SQL Editor:

```sql
alter table public.prospects validate constraint prospects_workspace_owner_required;
alter table public.prospect_workflows validate constraint prospect_workflows_workspace_required;
```

The table is private to server-side access. Use the Worker’s server-only Supabase key; do not grant browser roles access or expose that key.
