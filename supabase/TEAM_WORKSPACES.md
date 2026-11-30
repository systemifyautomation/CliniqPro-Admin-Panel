# Team workspaces and invitations

Run the migrations in this order:

1. `20261130_profiles_team_members.sql`
2. `20261130_team_workspaces.sql`

If these migrations were already run before stage definitions were introduced,
run `20261130_alter_existing_stage_json.sql` once after the workflow and
team-scoping migrations. This is the forward-only upgrade; do not re-run or
edit an already-applied migration.

Each user profile can join many `teams` through `team_members`. `Profiles.active_team_id` records the workspace selected for the current session. `team_invitations` records an invitation before it is accepted; its email is intentionally not a foreign key because the invited user may not exist in `auth.users` yet.

`teams.stage_definitions` is a single JSON array of `{ id, name }` objects. The Worker creates IDs and preserves them through renames. Per-prospect completion is stored separately in `prospect_workflows.stage_states` as a boolean JSON object keyed by those IDs.

Invite flow for the Worker:

1. Verify the signed-in requester is an `owner` or `admin` of the active team.
2. Insert or update the team invitation, then call Supabase Auth’s server-side invite endpoint for that email.
3. When the recipient completes the auth redirect, create the `team_members` row and set `Profiles.active_team_id` if it is empty.

## Supabase Auth configuration

The Worker sends invitations through Supabase Auth's server-side invite endpoint. In **Authentication → URL Configuration**, add this exact redirect URL to the allowed list:

`https://your-app-domain/__directory-admin/auth/confirm`

Set the Invite User email template body to `supabase/email-templates/invite-user.html`. It uses `{{ .ConfirmationURL }}`, so Supabase verifies the invitation before the Worker creates the team membership. Invite links expire according to the project's configured email OTP expiration.

Team switching updates only the signed-in user’s `Profiles.active_team_id`, after checking that user has an active membership in the requested team.
