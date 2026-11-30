const cookieOptions = "HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=604800";

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });
}

function readCookies(request) {
  return Object.fromEntries((request.headers.get("Cookie") || "").split(";").map((item) => item.trim().split(/=(.*)/s)).filter(([key]) => key).map(([key, value]) => [key, decodeURIComponent(value || "")]));
}

function sessionCookies(tokens) {
  if (!tokens?.access_token || !tokens?.refresh_token) return [];
  return [
    `cliniqpro_access=${encodeURIComponent(tokens.access_token)}; ${cookieOptions}`,
    `cliniqpro_refresh=${encodeURIComponent(tokens.refresh_token)}; ${cookieOptions}`,
  ];
}

function clearSessionCookies() {
  return ["cliniqpro_access=; HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=0", "cliniqpro_refresh=; HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=0"];
}

function withCookies(response, cookies) {
  const headers = new Headers(response.headers);
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function requestIsSameOrigin(request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}

function appUrl(env) {
  const value = env.APP_URL?.trim().replace(/\/$/, "");
  if (!value) throw new Error("APP_URL is not configured.");
  const parsed = new URL(value);
  if (parsed.protocol !== "https:") throw new Error("APP_URL must use HTTPS.");
  return parsed.origin;
}

async function payload(request) {
  try { return await request.json(); } catch { return {}; }
}

async function supabase(env, path, options = {}) {
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key) throw new Error("Authentication is temporarily unavailable. Please contact the administrator.");
  return fetch(`${url}/auth/v1${path}`, {
    ...options,
    headers: { apikey: key, "Content-Type": "application/json", ...(options.headers || {}) },
  });
}

async function supabaseJson(env, path, options = {}) {
  const response = await supabase(env, path, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.msg || body.message || "Could not reach Supabase.");
  return body;
}

async function sessionFromRequest(request, env) {
  const { cliniqpro_access: accessToken, cliniqpro_refresh: refreshToken } = readCookies(request);
  if (accessToken) {
    const response = await supabase(env, "/user", { headers: { Authorization: `Bearer ${accessToken}` } });
    if (response.ok) return { user: await response.json(), cookies: [] };
  }
  if (!refreshToken) return null;
  try {
    const tokens = await supabaseJson(env, "/token?grant_type=refresh_token", { method: "POST", body: JSON.stringify({ refresh_token: refreshToken }) });
    return { user: tokens.user, cookies: sessionCookies(tokens) };
  } catch {
    return null;
  }
}

function publicUser(user) {
  return { id: user.id, email: user.email, metadata: user.user_metadata || {} };
}

function placeList(payload) {
  const places = Array.isArray(payload) ? payload : ["practices", "places", "items", "results", "data"].map((key) => payload?.[key]).find(Array.isArray);
  if (!places) throw new Error("The places webhook must return a JSON list.");
  return places.map((place) => place?.json && typeof place.json === "object" ? place.json : place).filter((place) => place && typeof place === "object");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      if (!path.startsWith("/__directory-admin/")) return env.ASSETS.fetch(request);

      if (path === "/__directory-admin/auth/session" && request.method === "GET") {
        const session = await sessionFromRequest(request, env);
        return withCookies(json({ user: session ? publicUser(session.user) : null }), session?.cookies || (readCookies(request).cliniqpro_access ? clearSessionCookies() : []));
      }

      if (path === "/__directory-admin/auth/magic-link" && request.method === "POST") {
        if (!requestIsSameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
        const { email } = await payload(request);
        const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
        if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) return json({ error: "Enter a valid email address." }, 400);
        await supabaseJson(env, "/otp", { method: "POST", body: JSON.stringify({ email: normalizedEmail, create_user: true, email_redirect_to: `${appUrl(env)}/__directory-admin/auth/confirm` }) });
        return json({ ok: true, retryAfter: 20 });
      }

      if (path === "/__directory-admin/auth/confirm" && request.method === "GET") {
        const tokenHash = url.searchParams.get("token_hash");
        const type = url.searchParams.get("type") || "email";
        if (!tokenHash) return new Response("Invalid or expired sign-in link.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        const tokens = await supabaseJson(env, "/verify", { method: "POST", body: JSON.stringify({ token_hash: tokenHash, type }) });
        return withCookies(Response.redirect(`${appUrl(env)}/`, 302), sessionCookies(tokens));
      }

      if (path === "/__directory-admin/auth/sign-out" && request.method === "POST") {
        if (!requestIsSameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
        return withCookies(json({ ok: true }), clearSessionCookies());
      }

      const session = await sessionFromRequest(request, env);
      if (!session) return withCookies(json({ error: "Authentication required." }, 401), clearSessionCookies());

      if (path === "/__directory-admin/places" && request.method === "GET") {
        if (!env.N8N_SCRAPED_PLACES_WEBHOOK_URL) throw new Error("N8N_SCRAPED_PLACES_WEBHOOK_URL is not configured.");
        const response = await fetch(env.N8N_SCRAPED_PLACES_WEBHOOK_URL, { headers: { Accept: "application/json", ...(env.N8N_WEBHOOK_SECRET ? { "X-Cliniqpro-Webhook-Secret": env.N8N_WEBHOOK_SECRET } : {}) } });
        const raw = await response.text();
        if (!response.ok) throw new Error(`The places webhook returned ${response.status}.`);
        return withCookies(json({ places: placeList(JSON.parse(raw)) }), session.cookies);
      }

      return json({ error: "Not found." }, 404);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "Internal error." }, 500);
    }
  },
};
