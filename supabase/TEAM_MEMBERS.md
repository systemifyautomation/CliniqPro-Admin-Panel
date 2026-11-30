# Team members

The live Supabase inspection confirmed that the table is case-sensitive `public."Profiles"`; it currently contains no rows, so its existing field list could not be derived from a record.

Run [`migrations/20261130_profiles_team_members.sql`](migrations/20261130_profiles_team_members.sql) in Supabase SQL Editor. It adds team identity, role, lifecycle, and invitation-audit fields without replacing current profile columns.

Roles are `owner`, `admin`, and `member`. Statuses are `invited`, `active`, and `disabled`. The migration requires an existing `id` column, which should be the profile’s foreign key to `auth.users(id)`.
