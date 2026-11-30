const cookieOptions = "HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=604800";

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });
}

function readCookies(request) {
  return Object.fromEntries((request.headers.get("Cookie") || "").split(";").map((item) => item.trim().split(/=(.*)/s)).filter(([key]) => key).map(([key, value]) => [key, decodeURIComponent(value || "")]));
}

function sessionCookies(tokens) {
  if (!tokens?.access_token || !tokens?.refresh_token) return [];
  return [
    `scrapingma_access=${encodeURIComponent(tokens.access_token)}; ${cookieOptions}`,
    `scrapingma_refresh=${encodeURIComponent(tokens.refresh_token)}; ${cookieOptions}`,
  ];
}

function clearSessionCookies() {
  return ["scrapingma_access=; HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=0", "scrapingma_refresh=; HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=0"];
}

function withCookies(response, cookies) {
  const headers = new Headers(response.headers);
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function noCache(response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-cache, max-age=0, must-revalidate");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function requestIsSameOrigin(request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}

function appUrl(env, request) {
  const requestUrl = new URL(request.url);
  if (["localhost", "127.0.0.1", "::1"].includes(requestUrl.hostname)) return requestUrl.origin;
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

function clientIp(request) {
  const direct = request.headers.get("CF-Connecting-IP")?.trim();
  const forwarded = request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim();
  const ip = direct || forwarded;
  return ip && /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : null;
}

async function supabaseDatabase(env, path, options = {}) {
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key) throw new Error("Authentication is temporarily unavailable. Please contact the administrator.");
  const response = await fetch(`${url}/rest/v1${path}`, {
    ...options,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error("Authentication audit storage is unavailable. Please contact the administrator.");
  return body;
}

async function userExists(env, email) {
  return Boolean(await supabaseDatabase(env, "/rpc/auth_user_exists", { method: "POST", body: JSON.stringify({ candidate_email: email }) }));
}

async function logAuthActivity(env, request, activity) {
  await supabaseDatabase(env, "/Logs", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({
      email: activity.email || null,
      user_id: activity.userId || null,
      event: activity.event,
      outcome: activity.outcome,
      reason: activity.reason || null,
      ip_address: clientIp(request),
      user_agent: request.headers.get("User-Agent") || null,
      country: request.headers.get("CF-IPCountry") || null,
      request_id: request.headers.get("CF-Ray") || null,
    }),
  });
}

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

async function membershipsFor(env, profileId) {
  return supabaseDatabase(env, `/team_members?select=team_id,role,teams(id,name)&profile_id=eq.${encodeURIComponent(profileId)}&order=joined_at.asc`);
}

async function profileFor(env, profileId) {
  const rows = await supabaseDatabase(env, `/Profiles?select=id,active_team_id&id=eq.${encodeURIComponent(profileId)}&limit=1`);
  return rows[0] || null;
}

async function acceptPendingInvitations(env, user) {
  const email = normalizeEmail(user?.email);
  if (!user?.id || !email) return [];
  const invitations = await supabaseDatabase(env, `/team_invitations?select=id,team_id,role&email=eq.${encodeURIComponent(email)}&accepted_at=is.null&revoked_at=is.null`);
  if (!invitations.length) return [];
  const profile = await profileFor(env, user.id);
  if (!profile) throw new Error("Your profile is not ready yet. Contact an administrator to finish the profile setup, then sign in again.");
  const now = new Date().toISOString();
  for (const invitation of invitations) {
    await supabaseDatabase(env, "/team_members?on_conflict=team_id,profile_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ team_id: invitation.team_id, profile_id: user.id, role: invitation.role }) });
    await supabaseDatabase(env, `/team_invitations?id=eq.${encodeURIComponent(invitation.id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ accepted_at: now }) });
  }
  await supabaseDatabase(env, `/Profiles?id=eq.${encodeURIComponent(user.id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ...(profile.active_team_id ? {} : { active_team_id: invitations[0].team_id }), team_status: "active", joined_at: now }) });
  return invitations;
}

async function ensureWorkspace(env, user) {
  const memberships = await membershipsFor(env, user.id);
  if (memberships.length) return memberships;
  const profile = await profileFor(env, user.id);
  if (!profile) throw new Error("Your profile is not ready yet. Contact an administrator to finish the profile setup, then sign in again.");
  const prefix = (user.user_metadata?.name || user.email?.split("@")[0] || "My").trim().slice(0, 80);
  const teams = await supabaseDatabase(env, "/teams", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ name: `${prefix} workspace`, created_by: user.id }) });
  const team = teams[0];
  await supabaseDatabase(env, "/team_members", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ team_id: team.id, profile_id: user.id, role: "owner" }) });
  await supabaseDatabase(env, `/Profiles?id=eq.${encodeURIComponent(user.id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ active_team_id: team.id, team_role: "owner", team_status: "active", joined_at: new Date().toISOString() }) });
  return membershipsFor(env, user.id);
}

async function sessionFromRequest(request, env) {
  const { scrapingma_access: accessToken, scrapingma_refresh: refreshToken } = readCookies(request);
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

function queryNumber(value, fallback, maximum) { const parsed = Number.parseInt(value || "", 10); return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, maximum) : fallback; }
function prospectTable(env) { const table = env.SUPABASE_PROSPECTS_TABLE || env.SUPABASE_PRACTICES_TABLE || "prospects"; if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(table)) throw new Error("SUPABASE_PROSPECTS_TABLE is invalid."); return table; }
function searchTerm(value) { return (value || "").trim().replace(/[^\p{L}\p{N}\s.'-]/gu, "").slice(0, 100); }
async function supabasePractices(env, requestUrl, teamId) {
  const page = queryNumber(requestUrl.searchParams.get("page"), 1, 100000); const pageSize = queryNumber(requestUrl.searchParams.get("pageSize"), 25, 100);
  const params = new URLSearchParams({ select: "*", order: "business_name.asc", limit: String(pageSize), offset: String((page - 1) * pageSize), team_id: `eq.${teamId}` });
  const query = searchTerm(requestUrl.searchParams.get("q")); const status = searchTerm(requestUrl.searchParams.get("status"));
  if (query) params.set("or", `(business_name.ilike.*${query}*,city_slug.ilike.*${query}*,specialty_slug.ilike.*${query}*)`);
  if (status) params.set("status", `eq.${status}`);
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, ""); const key = env.SUPABASE_SECRET_KEY?.trim(); if (!url || !key) throw new Error("Prospect data is temporarily unavailable.");
  const response = await fetch(`${url}/rest/v1/${prospectTable(env)}?${params}`, { headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json", Prefer: "count=exact" } });
  const places = await response.json().catch(() => []); if (!response.ok) throw new Error("Could not load prospects from Supabase.");
  const total = Number.parseInt((response.headers.get("Content-Range") || "").split("/")[1], 10);
  return { places: Array.isArray(places) ? places : [], total: Number.isFinite(total) ? total : 0, page, pageSize };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      if (!path.startsWith("/__directory-admin/")) {
        // Do this at the edge as well as in the client so an authenticated
        // visitor can never remain on the sign-in URL after a refresh.
        if (path === "/login" && request.method === "GET") {
          const session = await sessionFromRequest(request, env);
          if (session) {
            return noCache(withCookies(Response.redirect(new URL("/", url).toString(), 302), session.cookies));
          }
        }
        const response = await env.ASSETS.fetch(request);
        return ["/", "/login", "/index.html"].includes(path) ? noCache(response) : response;
      }

      if (path === "/__directory-admin/auth/session" && request.method === "GET") {
        const session = await sessionFromRequest(request, env);
        return withCookies(json({ user: session ? publicUser(session.user) : null }), session?.cookies || (readCookies(request).scrapingma_access ? clearSessionCookies() : []));
      }

      if (path === "/__directory-admin/auth/exchange" && request.method === "POST") {
        if (!requestIsSameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
        const { access_token: accessToken, refresh_token: refreshToken } = await payload(request);
        if (!clientIp(request)) {
          await logAuthActivity(env, request, { event: "callback", outcome: "blocked", reason: "missing_ip" });
          return json({ error: "We could not verify your network address. Disable privacy relays or use another connection, then try again." }, 403);
        }
        if (typeof accessToken !== "string" || typeof refreshToken !== "string" || !accessToken || !refreshToken) return json({ error: "The sign-in link is incomplete or expired. Please request a new link." }, 400);
        const response = await supabase(env, "/user", { headers: { Authorization: `Bearer ${accessToken}` } });
        if (!response.ok) {
          await logAuthActivity(env, request, { event: "callback", outcome: "failed", reason: "invalid_session" });
          return json({ error: "The sign-in link is invalid or expired. Please request a new link." }, 401);
        }
        const user = await response.json();
        await acceptPendingInvitations(env, user);
        await logAuthActivity(env, request, { email: user.email, userId: user.id, event: "callback", outcome: "success" });
        return withCookies(json({ user: publicUser(user) }), sessionCookies({ access_token: accessToken, refresh_token: refreshToken }));
      }

      if (path === "/__directory-admin/auth/magic-link" && request.method === "POST") {
        if (!requestIsSameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
        const { email, intent } = await payload(request);
        const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
        const activity = intent === "sign_up" ? "sign_up" : "sign_in";
        if (!clientIp(request)) {
          await logAuthActivity(env, request, { email: normalizedEmail, event: activity, outcome: "blocked", reason: "missing_ip" });
          return json({ error: "We could not verify your network address. Disable privacy relays or use another connection, then try again." }, 403);
        }
        if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
          await logAuthActivity(env, request, { email: normalizedEmail, event: activity, outcome: "blocked", reason: "invalid_email" });
          return json({ error: "Enter a valid email address." }, 400);
        }
        const exists = await userExists(env, normalizedEmail);
        if (activity === "sign_in" && !exists) {
          await logAuthActivity(env, request, { email: normalizedEmail, event: activity, outcome: "blocked", reason: "account_not_found" });
          return json({ error: "No account exists for this email address. Create an account first." }, 404);
        }
        if (activity === "sign_up" && exists) {
          await logAuthActivity(env, request, { email: normalizedEmail, event: activity, outcome: "blocked", reason: "account_exists" });
          return json({ error: "An account already exists for this email address. Sign in instead." }, 409);
        }
        try {
          await supabaseJson(env, "/otp", { method: "POST", body: JSON.stringify({ email: normalizedEmail, create_user: activity === "sign_up", email_redirect_to: `${appUrl(env, request)}/__directory-admin/auth/confirm` }) });
          await logAuthActivity(env, request, { email: normalizedEmail, event: activity, outcome: "sent" });
        } catch (error) {
          await logAuthActivity(env, request, { email: normalizedEmail, event: activity, outcome: "failed", reason: "delivery_failed" }).catch(() => {});
          throw error;
        }
        return json({ ok: true, retryAfter: 20 });
      }

      if (path === "/__directory-admin/auth/confirm" && request.method === "GET") {
        const tokenHash = url.searchParams.get("token_hash");
        const type = url.searchParams.get("type") || "email";
        if (!clientIp(request)) {
          await logAuthActivity(env, request, { event: "callback", outcome: "blocked", reason: "missing_ip" });
          return json({ error: "We could not verify your network address. Disable privacy relays or use another connection, then try again." }, 403);
        }
        if (!tokenHash) return new Response("Invalid or expired sign-in link.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        try {
          const tokens = await supabaseJson(env, "/verify", { method: "POST", body: JSON.stringify({ token_hash: tokenHash, type }) });
          await acceptPendingInvitations(env, tokens.user);
          await logAuthActivity(env, request, { email: tokens.user?.email, userId: tokens.user?.id, event: "callback", outcome: "success" });
          return noCache(withCookies(Response.redirect(`${appUrl(env, request)}/?signed_in=1`, 302), sessionCookies(tokens)));
        } catch (error) {
          await logAuthActivity(env, request, { event: "callback", outcome: "failed", reason: "invalid_or_expired_token" }).catch(() => {});
          throw error;
        }
      }

      if (path === "/__directory-admin/auth/sign-out" && request.method === "POST") {
        if (!requestIsSameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
        return withCookies(json({ ok: true }), clearSessionCookies());
      }

      const session = await sessionFromRequest(request, env);
      if (!session) return withCookies(json({ error: "Authentication required." }, 401), clearSessionCookies());

      if (path === "/__directory-admin/teams" && request.method === "GET") {
        await acceptPendingInvitations(env, session.user);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        return withCookies(json({ teams: memberships.map((membership) => ({ id: membership.team_id, name: membership.teams?.name || "Untitled workspace", role: membership.role })), activeTeamId: profile?.active_team_id || memberships[0]?.team_id || null }), session.cookies);
      }

      if (path === "/__directory-admin/teams/active" && request.method === "POST") {
        if (!requestIsSameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
        const { teamId } = await payload(request);
        const memberships = await membershipsFor(env, session.user.id);
        if (typeof teamId !== "string" || !memberships.some((membership) => membership.team_id === teamId)) return json({ error: "You do not have access to that workspace." }, 403);
        await supabaseDatabase(env, `/Profiles?id=eq.${encodeURIComponent(session.user.id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ active_team_id: teamId }) });
        return withCookies(json({ ok: true, activeTeamId: teamId }), session.cookies);
      }

      if (path === "/__directory-admin/teams/invitations" && request.method === "POST") {
        if (!requestIsSameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
        const { email, role } = await payload(request);
        const invitee = normalizeEmail(email);
        if (!/^\S+@\S+\.\S+$/.test(invitee)) return json({ error: "Enter a valid email address." }, 400);
        if (!["admin", "member"].includes(role)) return json({ error: "Choose a valid workspace role." }, 400);
        const profile = await profileFor(env, session.user.id);
        const memberships = await ensureWorkspace(env, session.user);
        const activeMembership = memberships.find((membership) => membership.team_id === profile?.active_team_id) || memberships[0];
        if (!activeMembership || !["owner", "admin"].includes(activeMembership.role)) return json({ error: "Only workspace owners and admins can invite teammates." }, 403);
        const invitations = await supabaseDatabase(env, "/team_invitations?on_conflict=team_id,email", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=representation" }, body: JSON.stringify({ team_id: activeMembership.team_id, email: invitee, role, invited_by: session.user.id, invited_at: new Date().toISOString(), accepted_at: null, revoked_at: null }) });
        const invitation = invitations[0];
        try {
          await supabaseJson(env, "/invite", { method: "POST", body: JSON.stringify({ email: invitee, data: { team_id: activeMembership.team_id, invitation_id: invitation?.id }, redirect_to: `${appUrl(env, request)}/__directory-admin/auth/confirm` }) });
        } catch (error) {
          throw new Error(error.message || "Could not send the invitation email.");
        }
        return withCookies(json({ ok: true }), session.cookies);
      }

      if (path === "/__directory-admin/places" && request.method === "GET") {
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some((membership) => membership.team_id === profile?.active_team_id) ? profile.active_team_id : memberships[0]?.team_id;
        if (!activeTeamId) return withCookies(json({ places: [], total: 0, page: 1, pageSize: queryNumber(url.searchParams.get("pageSize"), 25, 100) }), session.cookies);
        return withCookies(json(await supabasePractices(env, url, activeTeamId)), session.cookies);
      }

      return json({ error: "Not found." }, 404);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "Internal error." }, 500);
    }
  },
};
