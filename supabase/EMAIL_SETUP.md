# Branded sign-in email setup

The application asks Supabase to send a passwordless magic link. Supabase, not the Vite app, sends the email. Configure these once in **Supabase Dashboard → Authentication → Email Templates**.

1. Open the **Magic Link** template, set the subject to `Your secure sign-in link to CliniqPro`, and replace its body with [`email-templates/magic-link.html`](email-templates/magic-link.html).
2. In **Authentication → URL Configuration**, set the Site URL to the deployed `APP_URL` and add this exact Redirect URL:

   ```text
   https://your-app.example/__directory-admin/auth/confirm
   ```

   For local development, add `http://127.0.0.1:5173/__directory-admin/auth/confirm`.
3. Set the same public application URL in `.env.local` as `APP_URL`. It must be HTTPS in production. Do not derive it from a request header.
4. In **Authentication → SMTP Settings**, configure and verify a custom sender before inviting real users. The default Supabase sender is only suitable for limited testing.
5. Send a test email, open it in a private browser window, and verify it creates a session and returns to the workspace.

The login link must retain this exact Supabase syntax:

```html
<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=email">Sign in</a>
```

Do not put Supabase secret keys, SMTP credentials, or real URLs in this repository.
