# Team workspaces and invitations

Run the migrations in this order:

1. `20261130_profiles_team_members.sql`
2. `20261130_team_workspaces.sql`

Each user profile can join many `teams` through `team_members`. `Profiles.active_team_id` records the workspace selected for the current session. `team_invitations` records an invitation before it is accepted; its email is intentionally not a foreign key because the invited user may not exist in `auth.users` yet.

Invite flow for the Worker:

1. Verify the signed-in requester is an `owner` or `admin` of the active team.
2. Insert or update the team invitation, then call Supabase Auth’s server-side invite endpoint for that email.
3. When the recipient completes the auth redirect, create the `team_members` row and set `Profiles.active_team_id` if it is empty.

## Supabase Auth configuration

The Worker sends invitations through Supabase Auth's server-side invite endpoint. In **Authentication → URL Configuration**, add this exact redirect URL to the allowed list:

`https://your-app-domain/__directory-admin/auth/confirm`

Set the Invite User email template body to `supabase/email-templates/invite-user.html`. It uses `{{ .ConfirmationURL }}`, so Supabase verifies the invitation before the Worker creates the team membership. Invite links expire according to the project's configured email OTP expiration.

Team switching updates only the signed-in user’s `Profiles.active_team_id`, after checking that user has an active membership in the requested team.
