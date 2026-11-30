# Authentication activity logs

1. In Supabase, open the SQL Editor and run [`migrations/20261130_auth_activity_logs.sql`](migrations/20261130_auth_activity_logs.sql).
2. Deploy the Worker and frontend together. The Worker uses its existing server-only `SUPABASE_SECRET_KEY` to write audit entries; do not expose that key in browser code.
3. Use [`auth_activity_logs.template.csv`](auth_activity_logs.template.csv) only for optional historical imports. The `Logs` table is populated automatically for new sign-in and sign-up attempts.

The table records the email, event, result, reason, source IP when supplied by Cloudflare, user agent, Cloudflare country code, request ID, and timestamp. Missing IP addresses are logged as blocked attempts and cannot receive a magic link.
