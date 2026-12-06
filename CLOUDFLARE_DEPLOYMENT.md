# Cloudflare deployment

The production app runs as a Cloudflare Worker: Vite's `dist` directory is served as static assets and the Worker handles the authenticated Supabase and n8n HTTP requests. No secret is included in browser code.

## One-time setup

1. Create or sign in to your Cloudflare account, then run:

   ```powershell
   npm install
   npm run cf:deploy
   ```

   Wrangler will request Cloudflare authorization and create the Worker.
2. Add each secret in the Cloudflare dashboard under **Workers & Pages → scrapingma-admin → Settings → Variables and Secrets**. Mark every value as **secret**:

   ```text
   SUPABASE_URL
   SUPABASE_SECRET_KEY
   N8N_SCRAPED_PLACES_WEBHOOK_URL
   N8N_COPYWRITING_WEBHOOK_URL
   N8N_WEBHOOK_SECRET
   APP_URL
   ```

   Set `APP_URL` to the final HTTPS Worker URL or custom domain, with no trailing slash. For this deployment, use `https://app.scraping.ma`.
3. Deploy once more: `npm run cf:deploy`.
4. In Supabase Authentication → URL Configuration, add:

   ```text
   https://app.scraping.ma/__directory-admin/auth/confirm
   ```

   Set the Supabase Site URL to the same production `APP_URL`.
5. Send a magic-link test and confirm it returns to the deployed workspace.

## Local Cloudflare check

After installing dependencies and setting the same values in `.dev.vars` (never commit that file), run:

```powershell
npm run cf:dev
```

Use an HTTPS production URL for `APP_URL`; the Worker rejects non-HTTPS values.
