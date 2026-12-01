# Branded authentication email setup

Supabase, not the Vite app, sends authentication emails. Configure these once in **Supabase Dashboard -> Authentication -> Email Templates**.

1. Open **Magic Link**, set the subject to `Your secure sign-in link to Scraping.ma`, replace the entire body with [`email-templates/magic-link.html`](email-templates/magic-link.html), then save. Do not edit only the button markup: a stale Supabase template can leave the link as a tiny, unstyled browser-default link.
2. Open **Confirm signup**, set the subject to `Confirm your Scraping.ma account`, and paste [`email-templates/confirm-signup.html`](email-templates/confirm-signup.html).
3. Open **Invite user**, set the subject to `You’re invited to a Scraping.ma workspace`, and paste [`email-templates/invite-user.html`](email-templates/invite-user.html). Keep `{{ .ConfirmationURL }}` intact; Supabase replaces it with the secure invitation-acceptance link.
4. In **Authentication -> URL Configuration**, set the Site URL to the deployed `APP_URL` and allow this Redirect URL:

   ```text
   https://app.scraping.ma/__directory-admin/auth/confirm
   ```

   For local development, also allow `http://localhost:5173/**` and `http://127.0.0.1:5173/**`. Supabase falls back to its Site URL when the requested redirect URL is not allow-listed.
5. The Magic Link template must use `{{ .RedirectTo }}`, not `{{ .SiteURL }}`. The application sends the current request origin as its redirect target, so a link requested from localhost returns to localhost and a link requested from the deployed app returns there.
6. Set the production public application URL in `.env.local` as `APP_URL`. It must be HTTPS in production; the local Vite server safely uses its localhost request origin instead.
7. In **Authentication -> SMTP Settings**, configure and verify the custom sender before inviting real users.
8. Send a test of each template in a private browser window and verify the resulting session returns to the workspace.

The magic-link template must retain this exact Supabase syntax. It sends the hash to the request-specific callback, which verifies it and writes the secure session cookies before redirecting to the workspace:

```html
<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=email">Sign in</a>
```

The sign-up confirmation template must retain `{{ .ConfirmationURL }}`. Do not put Supabase secret keys, SMTP credentials, or real URLs in this repository.
