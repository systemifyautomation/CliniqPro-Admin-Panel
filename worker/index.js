const cookieOptions = "HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=604800";
const scrapeRequestCooldowns = new Map();

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

function readCookies(request) {
  return Object.fromEntries(
    (request.headers.get("Cookie") || "")
      .split(";")
      .map((item) => item.trim().split(/=(.*)/s))
      .filter(([key]) => key)
      .map(([key, value]) => [key, decodeURIComponent(value || "")]),
  );
}

function sessionCookies(tokens) {
  if (!tokens?.access_token || !tokens?.refresh_token) return [];
  return [
    `scrapingma_access=${encodeURIComponent(tokens.access_token)}; ${cookieOptions}`,
    `scrapingma_refresh=${encodeURIComponent(tokens.refresh_token)}; ${cookieOptions}`,
  ];
}

function clearSessionCookies() {
  return [
    "scrapingma_access=; HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=0",
    "scrapingma_refresh=; HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=0",
  ];
}

function withCookies(response, cookies) {
  const headers = new Headers(response.headers);
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function noCache(response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-cache, max-age=0, must-revalidate");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function magicLinkCallbackPage() {
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Completing sign-in…</title></head>
<body><p id="status">Completing your secure sign-in…</p><script>
  (async () => {
    const status = document.getElementById("status");
    const tokens = new URLSearchParams(window.location.hash.slice(1));
    const access_token = tokens.get("access_token");
    const refresh_token = tokens.get("refresh_token");
    if (!access_token || !refresh_token) {
      status.textContent = "This sign-in link is incomplete or expired. Please request a new one.";
      return;
    }
    try {
      const response = await fetch("/__directory-admin/auth/exchange", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_token, refresh_token }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "We could not complete your sign-in.");
      window.location.replace("/?signed_in=1");
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : "We could not complete your sign-in. Please request a new link.";
    }
  })();
</script></body></html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

function requestIsSameOrigin(request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}

function appUrl(env, request) {
  const requestUrl = new URL(request.url);
  if (["localhost", "127.0.0.1", "::1"].includes(requestUrl.hostname))
    return requestUrl.origin;
  const value = env.APP_URL?.trim().replace(/\/$/, "");
  if (!value) throw new Error("APP_URL is not configured.");
  const parsed = new URL(value);
  if (parsed.protocol !== "https:") throw new Error("APP_URL must use HTTPS.");
  return parsed.origin;
}

async function payload(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

async function supabase(env, path, options = {}) {
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key)
    throw new Error(
      "Authentication is temporarily unavailable. Please contact the administrator.",
    );
  return fetch(`${url}/auth/v1${path}`, {
    ...options,
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
}

async function supabaseJson(env, path, options = {}) {
  const response = await supabase(env, path, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(body.msg || body.message || "Could not reach Supabase.");
  return body;
}

function clientIp(request) {
  const direct = request.headers.get("CF-Connecting-IP")?.trim();
  const forwarded = request.headers
    .get("X-Forwarded-For")
    ?.split(",")[0]
    ?.trim();
  const ip = direct || forwarded;
  return ip && /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : null;
}

async function supabaseDatabase(env, path, options = {}) {
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key)
    throw new Error(
      "Authentication is temporarily unavailable. Please contact the administrator.",
    );
  const response = await fetch(`${url}/rest/v1${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(
      "Authentication audit storage is unavailable. Please contact the administrator.",
    );
  return body;
}

async function supabaseStorage(env, path, options = {}) {
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key)
    throw new Error(
      "Profile storage is temporarily unavailable. Please contact the administrator.",
    );
  const response = await fetch(`${url}/storage/v1${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      ...(options.headers || {}),
    },
  });
  if (!response.ok) throw new Error("Could not save the profile image.");
  return response;
}

async function userExists(env, email) {
  return Boolean(
    await supabaseDatabase(env, "/rpc/auth_user_exists", {
      method: "POST",
      body: JSON.stringify({ candidate_email: email }),
    }),
  );
}

async function logAuthActivity(env, request, activity) {
  await supabaseDatabase(env, "/Logs", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({
      email: activity.email || null,
      user_id: activity.userId || null,
      team_id: activity.teamId || null,
      scrape_request_id: activity.scrapeRequestId || null,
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
  return supabaseDatabase(
    env,
    `/team_members?select=team_id,role,teams(id,name)&profile_id=eq.${encodeURIComponent(profileId)}&order=joined_at.asc`,
  );
}

async function profileFor(env, profileId) {
  const rows = await supabaseDatabase(
    env,
    `/Profiles?select=id,active_team_id,avatar_url&id=eq.${encodeURIComponent(profileId)}&limit=1`,
  );
  return rows[0] || null;
}

async function acceptPendingInvitations(env, user) {
  const email = normalizeEmail(user?.email);
  if (!user?.id || !email) return [];
  const invitations = await supabaseDatabase(
    env,
    `/team_invitations?select=id,team_id,role&email=eq.${encodeURIComponent(email)}&accepted_at=is.null&revoked_at=is.null`,
  );
  if (!invitations.length) return [];
  const profile = await profileFor(env, user.id);
  if (!profile)
    throw new Error(
      "Your profile is not ready yet. Contact an administrator to finish the profile setup, then sign in again.",
    );
  const now = new Date().toISOString();
  for (const invitation of invitations) {
    await supabaseDatabase(
      env,
      "/team_members?on_conflict=team_id,profile_id",
      {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          team_id: invitation.team_id,
          profile_id: user.id,
          role: invitation.role,
        }),
      },
    );
    await supabaseDatabase(
      env,
      `/team_invitations?id=eq.${encodeURIComponent(invitation.id)}`,
      {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ accepted_at: now }),
      },
    );
  }
  await supabaseDatabase(
    env,
    `/Profiles?id=eq.${encodeURIComponent(user.id)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        ...(profile.active_team_id
          ? {}
          : { active_team_id: invitations[0].team_id }),
        team_status: "active",
        joined_at: now,
      }),
    },
  );
  return invitations;
}

async function ensureWorkspace(env, user) {
  const memberships = await membershipsFor(env, user.id);
  if (memberships.length) return memberships;
  const profile = await profileFor(env, user.id);
  if (!profile)
    throw new Error(
      "Your profile is not ready yet. Contact an administrator to finish the profile setup, then sign in again.",
    );
  if (user.user_metadata?.workspace_onboarding !== "owner") {
    throw new Error(
      "This account is not connected to a workspace. Ask a workspace owner to invite this email address, then open the invitation link.",
    );
  }
  const prefix = (user.user_metadata?.name || user.email?.split("@")[0] || "My")
    .trim()
    .slice(0, 80);
  const teams = await supabaseDatabase(env, "/teams", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ name: `${prefix} workspace`, created_by: user.id }),
  });
  const team = teams[0];
  await supabaseDatabase(env, "/team_members", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({
      team_id: team.id,
      profile_id: user.id,
      role: "owner",
    }),
  });
  await supabaseDatabase(
    env,
    `/Profiles?id=eq.${encodeURIComponent(user.id)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        active_team_id: team.id,
        team_role: "owner",
        team_status: "active",
        joined_at: new Date().toISOString(),
      }),
    },
  );
  // A fresh installation can have legacy prospects before its first user
  // creates a workspace. Adopt them only when this is the sole workspace;
  // once multiple teams exist, never guess which team owns unassigned data.
  const allTeams = await supabaseDatabase(env, "/teams?select=id&limit=2");
  if (allTeams.length === 1) {
    await supabaseDatabase(env, "/prospects?team_id=is.null", {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        team_id: team.id,
        created_by: user.id,
        updated_by: user.id,
      }),
    });
  }
  return membershipsFor(env, user.id);
}

async function sessionFromRequest(request, env) {
  const { scrapingma_access: accessToken, scrapingma_refresh: refreshToken } =
    readCookies(request);
  if (accessToken) {
    const response = await supabase(env, "/user", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (response.ok) return { user: await response.json(), cookies: [] };
  }
  if (!refreshToken) return null;
  try {
    const tokens = await supabaseJson(env, "/token?grant_type=refresh_token", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    return { user: tokens.user, cookies: sessionCookies(tokens) };
  } catch {
    return null;
  }
}

function publicUser(user) {
  return { id: user.id, email: user.email, metadata: user.user_metadata || {} };
}

function queryNumber(value, fallback, maximum) {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isInteger(parsed) && parsed > 0
    ? Math.min(parsed, maximum)
    : fallback;
}
function prospectTable(env) {
  const table =
    env.SUPABASE_PROSPECTS_TABLE || env.SUPABASE_PRACTICES_TABLE || "prospects";
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(table))
    throw new Error("SUPABASE_PROSPECTS_TABLE is invalid.");
  return table;
}
function searchTerm(value) {
  return (value || "")
    .trim()
    .replace(/[^\p{L}\p{N}\s.'-]/gu, "")
    .slice(0, 100);
}
function cityFilterTerm(value) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 120);
}
function stageStateContains(stageId) {
  return `cs.{"${stageId}":true}`;
}
function stageStateDoesNotContain(stageId) {
  return `not.cs.{"${stageId}":true}`;
}
async function prospectStages(env, teamId) {
  const teams = await supabaseDatabase(
    env,
    `/teams?select=stage_definitions&id=eq.${encodeURIComponent(teamId)}&limit=1`,
  );
  return Array.isArray(teams[0]?.stage_definitions)
    ? teams[0].stage_definitions.filter(
        (stage) =>
          stage &&
          typeof stage.id === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            stage.id,
          ),
      )
    : [];
}
const editableResources = {
  prospects: {
    table: (env) => prospectTable(env),
    fields: new Set([
      "title",
      "city",
      "categoryName",
      "address",
      "phone",
      "email",
      "website",
      "description",
    ]),
  },
  clients: {
    table: () => "clients",
    fields: new Set([
      "name",
      "status",
      "contact_email",
      "contact_phone",
      "notes",
      "billing_notes",
    ]),
  },
  "client-payments": {
    table: () => "client_payments",
    fields: new Set([
      "amount",
      "currency",
      "status",
      "due_at",
      "paid_at",
      "payment_reference",
      "notes",
    ]),
  },
  "client-follow-ups": {
    table: () => "client_follow_ups",
    fields: new Set([
      "status",
      "channel",
      "scheduled_for",
      "completed_at",
      "assigned_to",
      "notes",
    ]),
  },
  "client-deliverables": {
    table: () => "client_deliverables",
    fields: new Set([
      "title",
      "description",
      "status",
      "due_at",
      "delivered_at",
      "assigned_to",
      "notes",
    ]),
  },
};
function editableChanges(resource, changes) {
  if (!changes || typeof changes !== "object" || Array.isArray(changes))
    return null;
  const entries = Object.entries(changes);
  const protectedProspectFields = new Set([
    "id", "team_id", "created_by", "updated_by", "created_at", "updated_at",
    "scrape_request_id", "prospect_workflows",
  ]);
  const readOnlyProspectFields = new Set([
    "reviews", "images", "imageurls", "photos", "location", "profileid",
    "permanentlyclosed", "temporarilyclosed", "placeid",
  ]);
  const normalizedProspectField = (field) =>
    String(field).replace(/[^a-z0-9]/gi, "").toLowerCase();
  if (
    !entries.length ||
    entries.some(
      ([field, value]) =>
        (resource === "prospects"
          ? protectedProspectFields.has(field) || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(field)
            || readOnlyProspectFields.has(normalizedProspectField(field))
          : !editableResources[resource]?.fields.has(field)) ||
        (value !== null &&
          typeof value !== "string" &&
          typeof value !== "number" &&
          (resource !== "prospects" ||
            (typeof value !== "boolean" &&
              (typeof value !== "object" || value === null)))),
    )
  )
    return null;
  if (resource === "prospects" && JSON.stringify(changes).length > 100000)
    return null;
  const normalized = Object.fromEntries(
    entries.map(([field, value]) => [
      field,
      typeof value === "string" ? value.trim().slice(0, 10000) : value,
    ]),
  );
  if (
    Object.hasOwn(normalized, "amount") &&
    (!Number.isFinite(Number(normalized.amount)) ||
      Number(normalized.amount) < 0)
  )
    return null;
  return normalized;
}
function importRecords(body, allowedFields) {
  const records = Array.isArray(body?.records) ? body.records : null;
  if (!records?.length || records.length > 1000)
    throw new Error("Import 1 to 1,000 records at a time.");
  return records.map((record) => {
    if (!record || typeof record !== "object" || Array.isArray(record))
      throw new Error("Every imported row must be an object.");
    const entries = Object.entries(record).filter(
      ([key, value]) =>
        allowedFields.has(key) &&
        value !== null &&
        value !== undefined &&
        String(value).trim(),
    );
    if (!entries.length)
      throw new Error("Every imported row needs at least one mapped value.");
    if (Object.keys(record).some((key) => !allowedFields.has(key)))
      throw new Error("An import contains an unsupported field.");
    return Object.fromEntries(
      entries.map(([key, value]) => [
        key,
        String(value).trim().slice(0, 10000),
      ]),
    );
  });
}
function importLeadRecords(body) {
  const records = importRecords(
    body,
    new Set([
      "name",
      "email",
      "phone_number",
      "specialty",
      "practice_status",
      "message",
      "form_url",
      "form_label",
      "platform",
      "received_at",
    ]),
  );
  return records.map((record) => {
    const {
      form_url: formUrl,
      form_label: formLabel,
      platform,
      received_at: receivedAt,
      name, phone_number, email, specialty, practice_status, message,
    } = record;
    const date =
      receivedAt && !Number.isNaN(Date.parse(receivedAt))
        ? new Date(receivedAt).toISOString()
        : new Date().toISOString();
    return {
      name: name || null,
      phone_number: phone_number || null,
      email: email || null,
      specialty: specialty || null,
      practice_status: practice_status || null,
      other_fields: message ? { message } : {},
      form_label: formLabel || null,
      form_url: /^https?:\/\//i.test(formUrl || "")
        ? formUrl
        : "https://manual-import.invalid/",
      platform: (platform || "manual import").slice(0, 100),
      received_at: date,
    };
  });
}
async function insertImportedRecords(env, table, records) {
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key)
    throw new Error("Import storage is temporarily unavailable.");
  const response = await fetch(`${url}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(records),
  });
  if (!response.ok) throw new Error("Could not save the imported records.");
}
function templatePayload(body, channel) {
  if (
    typeof body?.content !== "string" ||
    !body.content.trim() ||
    body.content.length > 100000 ||
    typeof body.isHtml !== "boolean" ||
    typeof body.isArabic !== "boolean" ||
    (channel !== "email" && body.isHtml)
  )
    return null;
  return {
    content: body.content,
    is_html: body.isHtml,
    is_arabic: body.isArabic,
  };
}
const defaultClientSettings = {
  stages: ["Onboarding", "Active", "Paused", "Completed"],
  currency: "MAD",
  paymentTermsDays: 30,
  invoiceTemplate: {
    prefix: "INV",
    dueNote: "Payment is due within 30 days.",
    footer: "Thank you for your business.",
  },
};
function clientSettingsPayload(body) {
  const settings = body?.settings;
  if (
    !settings ||
    typeof settings !== "object" ||
    Array.isArray(settings) ||
    !Array.isArray(settings.stages) ||
    settings.stages.length < 1 ||
    settings.stages.length > 20 ||
    typeof settings.currency !== "string" ||
    !/^[A-Za-z]{3}$/.test(settings.currency) ||
    !Number.isInteger(settings.paymentTermsDays) ||
    settings.paymentTermsDays < 0 ||
    settings.paymentTermsDays > 365 ||
    !settings.invoiceTemplate ||
    typeof settings.invoiceTemplate !== "object" ||
    Array.isArray(settings.invoiceTemplate)
  )
    return null;
  const stages = settings.stages
    .map((stage) =>
      typeof stage === "string" ? stage.trim().slice(0, 80) : "",
    )
    .filter(Boolean);
  if (
    stages.length !== settings.stages.length ||
    new Set(stages.map((stage) => stage.toLowerCase())).size !== stages.length
  )
    return null;
  const prefix =
    typeof settings.invoiceTemplate.prefix === "string"
      ? settings.invoiceTemplate.prefix.trim().slice(0, 20)
      : "";
  const dueNote =
    typeof settings.invoiceTemplate.dueNote === "string"
      ? settings.invoiceTemplate.dueNote.trim().slice(0, 500)
      : "";
  const footer =
    typeof settings.invoiceTemplate.footer === "string"
      ? settings.invoiceTemplate.footer.trim().slice(0, 1000)
      : "";
  if (!prefix) return null;
  return {
    stages,
    currency: settings.currency.toUpperCase(),
    paymentTermsDays: settings.paymentTermsDays,
    invoiceTemplate: { prefix, dueNote, footer },
  };
}
function scrapeRequestPayload(body) {
  const country =
    typeof body?.country === "string" ? body.country.trim().slice(0, 80) : "";
  const city =
    typeof body?.city === "string" ? body.city.trim().slice(0, 120) : "";
  const rawKeywords = Array.isArray(body?.keywords) ? body.keywords : [];
  const keywords = [
    ...new Set(
      rawKeywords
        .map((keyword) =>
          typeof keyword === "string" ? keyword.trim().slice(0, 100) : "",
        )
        .filter(Boolean),
    ),
  ];
  const maxPlaces = Number(body?.max_places);
  if (
    !country ||
    !city ||
    !keywords.length ||
    keywords.length > 20 ||
    !Number.isInteger(maxPlaces) ||
    maxPlaces < 1 ||
    maxPlaces > 1000
  )
    return null;
  return { country, city, keywords, max_places: maxPlaces };
}
function copywritingRequestPayload(body) {
  const type = typeof body?.type === "string" ? body.type.trim() : "";
  const brief =
    typeof body?.brief === "string" ? body.brief.trim().slice(0, 12000) : "";
  const audience =
    typeof body?.audience === "string"
      ? body.audience.trim().slice(0, 1200)
      : "";
  const goal =
    typeof body?.goal === "string" ? body.goal.trim().slice(0, 300) : "";
  const tone =
    typeof body?.tone === "string" ? body.tone.trim().slice(0, 300) : "";
  if (!['vsl', 'ad', 'blog'].includes(type) || !brief) return null;
  return { type, brief, audience, goal, tone };
}
function scrapeKeywordsPayload(body) {
  if (!Array.isArray(body?.keywords) || body.keywords.length > 100) return null;
  const keywords = body.keywords
    .map((item) => ({
      keyword:
        typeof item === "string"
          ? item.trim().slice(0, 100)
          : typeof item?.keyword === "string"
            ? item.keyword.trim().slice(0, 100)
            : typeof item?.specialty === "string"
              ? item.specialty.trim().slice(0, 100)
              : "",
      description:
        typeof item?.description === "string"
          ? item.description.trim().slice(0, 1000)
          : typeof item?.definition === "string"
            ? item.definition.trim().slice(0, 1000)
            : "",
    }))
    .filter((item) => item.keyword);
  return keywords.length === body.keywords.length &&
    new Set(keywords.map((item) => item.keyword.toLocaleLowerCase())).size ===
      keywords.length
    ? keywords
    : null;
}
function n8nWebhookHeaders(env) {
  const secret = env.N8N_WEBHOOK_SECRET?.trim();
  if (!secret) throw new Error("The n8n webhook secret is not configured.");
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    // This must match the Header Auth credential configured on the n8n
    // webhook. The secret remains server-only and is never sent to browsers.
    "x-cliniqpro-webhook-secret": secret,
  };
}
function claimScrapeRequestCooldown(teamId, profileId) {
  const cooldownKey = `${teamId}:${profileId}`;
  const now = Date.now();
  const lastRequestAt = scrapeRequestCooldowns.get(cooldownKey) || 0;
  const retryAfter = 60_000 - (now - lastRequestAt);
  if (retryAfter > 0) {
    const error = new Error(
      `Please wait ${Math.ceil(retryAfter / 1000)} seconds before starting another scrape.`,
    );
    error.status = 429;
    throw error;
  }
  scrapeRequestCooldowns.set(cooldownKey, now);
  return cooldownKey;
}
async function createScrapeRequest(env, input, teamId, profileId) {
  const rows = await supabaseDatabase(env, "/scrape_requests", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      team_id: teamId,
      requested_by: profileId,
      country: input.country,
      city: input.city,
      keywords: input.keywords,
      max_places: input.max_places,
      status: "launched",
    }),
  });
  if (!rows?.[0]?.id) throw new Error("Could not create the scrape activity.");
  return rows[0];
}
async function setScrapeRequestStatus(env, scrapeRequestId, status) {
  await supabaseDatabase(
    env,
    `/scrape_requests?id=eq.${encodeURIComponent(scrapeRequestId)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ status }),
    },
  );
}
async function requestScrape(env, input, teamId, profileId, scrapeRequestId) {
  // N8N_SCRAPED_PLACES_WEBHOOK_URL is the established deployment name.
  // Keep N8N_CREATE_SCRAPE_WEBHOOK_URL as the clearer alias for new installs.
  const webhookUrl = (
    env.N8N_CREATE_SCRAPE_WEBHOOK_URL || env.N8N_SCRAPED_PLACES_WEBHOOK_URL
  )?.trim();
  if (!webhookUrl) throw new Error("The scrape webhook URL is not configured.");
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: n8nWebhookHeaders(env),
    body: JSON.stringify({
      ...input,
      team_id: teamId,
      profile_id: profileId,
      scrape_request_id: scrapeRequestId,
    }),
  });
  const raw = await response.text();
  if (!response.ok) {
    throw new Error(`The scrape webhook returned ${response.status}.`);
  }
  try {
    return JSON.parse(raw);
  } catch {
    return { message: raw || "Scrape requested." };
  }
}
async function requestCopywriting(env, input, teamId, profileId) {
  const webhookUrl = env.N8N_COPYWRITING_WEBHOOK_URL?.trim();
  if (!webhookUrl)
    throw new Error("The copywriting webhook URL is not configured.");
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: n8nWebhookHeaders(env),
    body: JSON.stringify({
      ...input,
      team_id: teamId,
      profile_id: profileId,
    }),
  });
  const raw = await response.text();
  if (!response.ok)
    throw new Error(`The copywriting webhook returned ${response.status}.`);
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}
function copywritingContent(result) {
  if (typeof result === "string") return result.trim().slice(0, 50000);
  if (Array.isArray(result)) {
    for (const item of result) {
      const content = copywritingContent(item);
      if (content) return content;
    }
    return "";
  }
  if (!result || typeof result !== "object") return "";
  for (const key of ["content", "copy", "output", "text", "result"]) {
    if (typeof result[key] === "string" && result[key].trim())
      return result[key].trim().slice(0, 50000);
  }
  return "";
}
async function supabasePractices(env, requestUrl, teamId) {
  const prospectId = requestUrl.searchParams.get("prospectId") || "";
  const page = queryNumber(requestUrl.searchParams.get("page"), 1, 100000);
  const pageSize = queryNumber(
    requestUrl.searchParams.get("pageSize"),
    25,
    100,
  );
  const sort = requestUrl.searchParams.get("sort") || "name_asc";
  const sortOrders = {
    name_asc: "title.asc",
    name_desc: "title.desc",
    newest: "created_at.desc",
    oldest: "created_at.asc",
    city_asc: "city.asc",
    city_desc: "city.desc",
  };
  const params = new URLSearchParams({
    select: "*,prospect_workflows(stage_states,notes,is_paused,paused_at),cliniqpro_profile_deletion_requests(status)",
    order: sortOrders[sort] || sortOrders.name_asc,
    limit: String(pageSize),
    offset: String(prospectId ? 0 : (page - 1) * pageSize),
    team_id: `eq.${teamId}`,
  });
  const query = searchTerm(requestUrl.searchParams.get("q"));
  const stageId = requestUrl.searchParams.get("stageId") || "";
  const categoryInput = requestUrl.searchParams.get("categories") || "";
  const city = cityFilterTerm(requestUrl.searchParams.get("city"));
  const createdAfter = requestUrl.searchParams.get("createdAfter") || "";
  const createdBefore = requestUrl.searchParams.get("createdBefore") || "";
  if (prospectId) {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        prospectId,
      )
    )
      throw new Error("The prospect identifier is invalid.");
    params.set("id", `eq.${prospectId}`);
  }
  if (query)
    params.set(
      "or",
      `(title.ilike.*${query}*,city.ilike.*${query}*,categoryName.ilike.*${query}*)`,
    );
  let categories = [];
  if (categoryInput) {
    try {
      const parsed = JSON.parse(categoryInput);
      if (!Array.isArray(parsed)) throw new Error();
      categories = [...new Set(parsed.map(searchTerm).filter(Boolean))].slice(0, 50);
    } catch {
      throw new Error("The category filter is invalid.");
    }
    if (!categories.length) throw new Error("The category filter is invalid.");
    params.set(
      "categoryName",
      `in.(${categories.map((category) => `"${category}"`).join(",")})`,
    );
  }
  // City options are normalized for display, but legacy imports can still
  // contain different casing or surrounding whitespace. Match the selected
  // city without turning that presentation difference into an empty list.
  if (city) params.set("city", `ilike.*${city.replace(/[\\*%]/g, "\\$&")}*`);
  if (createdAfter) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(createdAfter))
      throw new Error("The start date filter is invalid.");
    params.append("created_at", `gte.${createdAfter}T00:00:00.000Z`);
  }
  if (createdBefore) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(createdBefore))
      throw new Error("The end date filter is invalid.");
    const endOfDay = new Date(`${createdBefore}T00:00:00.000Z`);
    endOfDay.setUTCDate(endOfDay.getUTCDate() + 1);
    params.append("created_at", `lt.${endOfDay.toISOString()}`);
  }
  if (stageId) {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        stageId,
      )
    )
      throw new Error("The stage filter is invalid.");
    const stages = await prospectStages(env, teamId);
    const selectedStageIndex = stages.findIndex(
      (stage) => stage.id === stageId,
    );
    if (selectedStageIndex < 0)
      throw new Error("That status is not available in this workspace.");

    const laterStages = stages.slice(selectedStageIndex + 1);
    if (selectedStageIndex === 0) {
      // A prospect without a workflow (or with an untouched workflow) is shown
      // as the first stage in the UI. Keep that same meaning when filtering.
      params.set(
        "select",
        "*,prospect_workflows(stage_states,notes,is_paused,paused_at),stage_match:prospect_workflows(),unstarted_workflow:prospect_workflows(),cliniqpro_profile_deletion_requests(status)",
      );
      params.set("stage_match.stage_states", stageStateContains(stageId));
      for (const stage of laterStages)
        params.append(
          "stage_match.stage_states",
          stageStateDoesNotContain(stage.id),
        );
      for (const stage of stages)
        params.append(
          "unstarted_workflow.stage_states",
          stageStateDoesNotContain(stage.id),
        );
      params.set(
        "or",
        "(stage_match.not.is.null,unstarted_workflow.not.is.null,prospect_workflows.is.null)",
      );
    } else {
      params.set(
        "select",
        "*,prospect_workflows!inner(stage_states,notes,is_paused,paused_at),cliniqpro_profile_deletion_requests(status)",
      );
      params.set(
        "prospect_workflows.stage_states",
        stageStateContains(stageId),
      );
      for (const stage of laterStages)
        params.append(
          "prospect_workflows.stage_states",
          stageStateDoesNotContain(stage.id),
        );
    }
  }
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key)
    throw new Error("Prospect data is temporarily unavailable.");
  const response = await fetch(
    `${url}/rest/v1/${prospectTable(env)}?${params}`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
        Prefer: "count=exact",
      },
    },
  );
  const places = await response.json().catch(() => []);
  if (!response.ok) throw new Error("Could not load prospects from Supabase.");
  const total = Number.parseInt(
    (response.headers.get("Content-Range") || "").split("/")[1],
    10,
  );
  return {
    places: Array.isArray(places) ? places : [],
    total: Number.isFinite(total) ? total : 0,
    page,
    pageSize,
  };
}
async function prospectCategories(env, teamId) {
  const rows = await supabaseDatabase(
    env,
    `/${prospectTable(env)}?select=categoryName&team_id=eq.${encodeURIComponent(teamId)}&categoryName=not.is.null&order=categoryName.asc&limit=10000`,
  );
  return [...new Set(
    (Array.isArray(rows) ? rows : [])
      .map((row) => typeof row.categoryName === "string" ? row.categoryName.trim() : "")
      .filter(Boolean),
  )].sort((left, right) => left.localeCompare(right));
}
async function prospectCities(env, teamId) {
  const pageSize = 1000;
  const rows = [];
  for (let offset = 0; offset < 100000; offset += pageSize) {
    const page = await supabaseDatabase(
      env,
      `/${prospectTable(env)}?select=city&team_id=eq.${encodeURIComponent(teamId)}&city=not.is.null&order=city.asc&limit=${pageSize}&offset=${offset}`,
    );
    if (!Array.isArray(page) || !page.length) break;
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return [...new Set(
    rows.map((row) => typeof row.city === "string" ? row.city.trim() : "")
      .filter(Boolean),
  )].sort((left, right) => left.localeCompare(right));
}
async function supabaseAppointmentRequests(env, requestUrl, teamId) {
  const page = queryNumber(requestUrl.searchParams.get("page"), 1, 100000);
  const pageSize = queryNumber(requestUrl.searchParams.get("pageSize"), 25, 100);
  const params = new URLSearchParams({
    select: "id,submitted_at,patient_full_name,patient_phone_e164,patient_phone_country_code,patient_phone_national_number,preferred_datetime,requested_services,patient_message,practice_id,practice_name,practice_city,practice_specialty,practice_url",
    order: requestUrl.searchParams.get("sort") === "oldest" ? "submitted_at.asc,id.asc" : "submitted_at.desc,id.asc",
    limit: String(pageSize), offset: String((page - 1) * pageSize), team_id: `eq.${teamId}`,
  });
  for (const [key, operator] of [["receivedAfter", "gte"], ["receivedBefore", "lt"]]) {
    const date = requestUrl.searchParams.get(key) || "";
    if (!date) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("The date filter is invalid.");
    const parsed = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new Error("The date filter is invalid.");
    if (key === "receivedBefore") parsed.setUTCDate(parsed.getUTCDate() + 1);
    params.append("submitted_at", `${operator}.${parsed.toISOString()}`);
  }
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key) throw new Error("RDV data is temporarily unavailable.");
  const response = await fetch(`${url}/rest/v1/appointment_requests?${params}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json", Prefer: "count=exact" },
  });
  if (!response.ok) throw new Error("Could not load RDV requests from Supabase.");
  const records = await response.json();
  const total = Number.parseInt((response.headers.get("Content-Range") || "").split("/")[1], 10);
  return { requests: Array.isArray(records) ? records : [], total: Number.isFinite(total) ? total : 0, page, pageSize };
}
async function supabaseIntakeLeads(env, requestUrl, teamId) {
  const leadId = requestUrl.searchParams.get("leadId") || "";
  if (leadId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(leadId))
    throw new Error("The lead identifier is invalid.");
  const page = queryNumber(requestUrl.searchParams.get("page"), 1, 100000);
  const pageSize = queryNumber(
    requestUrl.searchParams.get("pageSize"),
    25,
    100,
  );
  const sortOrders = { newest: "received_at.desc,id.asc", oldest: "received_at.asc,id.asc", name_asc: "name.asc.nullslast,id.asc", name_desc: "name.desc.nullslast,id.asc" };
  const sort = requestUrl.searchParams.get("sort") || "newest";
  const params = new URLSearchParams({
    select: "id,name,phone_number,email,specialty,practice_status,other_fields,form_label,form_url,platform,received_at,created_at,stage_states,notes",
    order: sortOrders[sort] || sortOrders.newest,
    limit: String(pageSize),
    offset: String(leadId ? 0 : (page - 1) * pageSize),
    team_id: `eq.${teamId}`,
  });
  if (leadId) params.set("id", `eq.${leadId}`);
  const query = searchTerm(requestUrl.searchParams.get("q"));
  if (query)
    params.set("or", `(name.ilike.*${query}*,email.ilike.*${query}*,phone_number.ilike.*${query}*,form_label.ilike.*${query}*,form_url.ilike.*${query}*,platform.ilike.*${query}*)`);
  const stageId = requestUrl.searchParams.get("stageId") || "";
  if (stageId) {
    const stages = await prospectStages(env, teamId);
    const index = stages.findIndex((stage) => stage.id === stageId);
    if (index < 0) throw new Error("That status is not available in this workspace.");
    params.append("stage_states", stageStateContains(stageId));
    for (const stage of stages.slice(index + 1))
      params.append("stage_states", stageStateDoesNotContain(stage.id));
  }
  const receivedAfter = requestUrl.searchParams.get("receivedAfter") || "";
  const receivedBefore = requestUrl.searchParams.get("receivedBefore") || "";
  if (receivedAfter) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(receivedAfter) || Number.isNaN(Date.parse(`${receivedAfter}T00:00:00.000Z`))) throw new Error("The start date filter is invalid.");
    params.append("received_at", `gte.${receivedAfter}T00:00:00.000Z`);
  }
  if (receivedBefore) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(receivedBefore) || Number.isNaN(Date.parse(`${receivedBefore}T00:00:00.000Z`))) throw new Error("The end date filter is invalid.");
    const endOfDay = new Date(`${receivedBefore}T00:00:00.000Z`);
    endOfDay.setUTCDate(endOfDay.getUTCDate() + 1);
    params.append("received_at", `lt.${endOfDay.toISOString()}`);
  }
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key)
    throw new Error("Intake lead data is temporarily unavailable.");
  const response = await fetch(`${url}/rest/v1/intake_leads?${params}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
      Prefer: "count=exact",
    },
  });
  const leads = await response.json().catch(() => []);
  if (!response.ok)
    throw new Error("Could not load intake leads from Supabase.");
  const total = Number.parseInt(
    (response.headers.get("Content-Range") || "").split("/")[1],
    10,
  );
  return {
    leads: Array.isArray(leads) ? leads : [],
    total: Number.isFinite(total) ? total : 0,
    page,
    pageSize,
  };
}
function requiredUuid(value, message) {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
    throw new Error(message);
  return value;
}
async function recentScrapeProspects(env, teamId, profileId, scrapeRequestId) {
  const requestId = requiredUuid(
    scrapeRequestId,
    "The scrape request ID is invalid.",
  );
  const params = new URLSearchParams({
    select: "id,title,city,categoryName",
    team_id: `eq.${teamId}`,
    created_by: `eq.${profileId}`,
    scrape_request_id: `eq.${requestId}`,
    order: "id.desc",
    limit: "25",
  });
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key)
    throw new Error("Prospect data is temporarily unavailable.");
  const response = await fetch(
    `${url}/rest/v1/${prospectTable(env)}?${params}`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
      },
    },
  );
  const prospects = await response.json().catch(() => []);
  if (!response.ok)
    throw new Error("Could not check scrape results from Supabase.");
  return { prospects: Array.isArray(prospects) ? prospects : [] };
}
async function scrapeHistory(env, teamId, profileId) {
  const params = new URLSearchParams({
    select: "id,country,city,keywords,max_places,status,created_at",
    team_id: `eq.${teamId}`,
    requested_by: `eq.${profileId}`,
    order: "created_at.desc",
    limit: "25",
  });
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key)
    throw new Error("Scrape history is temporarily unavailable.");
  const response = await fetch(`${url}/rest/v1/scrape_requests?${params}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
    },
  });
  const requests = await response.json().catch(() => []);
  if (!response.ok)
    throw new Error("Could not load scrape history from Supabase.");
  return { requests: Array.isArray(requests) ? requests : [] };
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
            return noCache(
              withCookies(
                Response.redirect(new URL("/", url).toString(), 302),
                session.cookies,
              ),
            );
          }
        }
        const response = await env.ASSETS.fetch(request);
        return ["/", "/login", "/index.html"].includes(path)
          ? noCache(response)
          : response;
      }

      if (
        path === "/__directory-admin/auth/session" &&
        request.method === "GET"
      ) {
        const session = await sessionFromRequest(request, env);
        return withCookies(
          json({ user: session ? publicUser(session.user) : null }),
          session?.cookies ||
            (readCookies(request).scrapingma_access
              ? clearSessionCookies()
              : []),
        );
      }

      if (
        path === "/__directory-admin/auth/exchange" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const { access_token: accessToken, refresh_token: refreshToken } =
          await payload(request);
        if (!clientIp(request)) {
          await logAuthActivity(env, request, {
            event: "callback",
            outcome: "blocked",
            reason: "missing_ip",
          });
          return json(
            {
              error:
                "We could not verify your network address. Disable privacy relays or use another connection, then try again.",
            },
            403,
          );
        }
        if (
          typeof accessToken !== "string" ||
          typeof refreshToken !== "string" ||
          !accessToken ||
          !refreshToken
        )
          return json(
            {
              error:
                "The sign-in link is incomplete or expired. Please request a new link.",
            },
            400,
          );
        const response = await supabase(env, "/user", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!response.ok) {
          await logAuthActivity(env, request, {
            event: "callback",
            outcome: "failed",
            reason: "invalid_session",
          });
          return json(
            {
              error:
                "The sign-in link is invalid or expired. Please request a new link.",
            },
            401,
          );
        }
        const user = await response.json();
        await acceptPendingInvitations(env, user);
        await logAuthActivity(env, request, {
          email: user.email,
          userId: user.id,
          event: "callback",
          outcome: "success",
        });
        return withCookies(
          json({ user: publicUser(user) }),
          sessionCookies({
            access_token: accessToken,
            refresh_token: refreshToken,
          }),
        );
      }

      if (
        path === "/__directory-admin/auth/magic-link" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const { email, intent } = await payload(request);
        const normalizedEmail =
          typeof email === "string" ? email.trim().toLowerCase() : "";
        const activity = intent === "sign_up" ? "sign_up" : "sign_in";
        if (!clientIp(request)) {
          await logAuthActivity(env, request, {
            email: normalizedEmail,
            event: activity,
            outcome: "blocked",
            reason: "missing_ip",
          });
          return json(
            {
              error:
                "We could not verify your network address. Disable privacy relays or use another connection, then try again.",
            },
            403,
          );
        }
        if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
          await logAuthActivity(env, request, {
            email: normalizedEmail,
            event: activity,
            outcome: "blocked",
            reason: "invalid_email",
          });
          return json({ error: "Enter a valid email address." }, 400);
        }
        const exists = await userExists(env, normalizedEmail);
        if (activity === "sign_in" && !exists) {
          await logAuthActivity(env, request, {
            email: normalizedEmail,
            event: activity,
            outcome: "blocked",
            reason: "account_not_found",
          });
          return json(
            {
              error:
                "No account exists for this email address. Create an account first.",
            },
            404,
          );
        }
        if (activity === "sign_up" && exists) {
          await logAuthActivity(env, request, {
            email: normalizedEmail,
            event: activity,
            outcome: "blocked",
            reason: "account_exists",
          });
          return json(
            {
              error:
                "An account already exists for this email address. Sign in instead.",
            },
            409,
          );
        }
        try {
          await supabaseJson(env, "/otp", {
            method: "POST",
            body: JSON.stringify({
              email: normalizedEmail,
              create_user: activity === "sign_up",
              // This URL is allow-listed in Supabase. Its response runs the
              // fragment-token exchange in the browser before entering the app.
              email_redirect_to: `${appUrl(env, request)}/__directory-admin/auth/confirm`,
              ...(activity === "sign_up"
                ? { data: { workspace_onboarding: "owner" } }
                : {}),
            }),
          });
          await logAuthActivity(env, request, {
            email: normalizedEmail,
            event: activity,
            outcome: "sent",
          });
        } catch (error) {
          await logAuthActivity(env, request, {
            email: normalizedEmail,
            event: activity,
            outcome: "failed",
            reason: "delivery_failed",
          }).catch(() => {});
          throw error;
        }
        return json({ ok: true, retryAfter: 20 });
      }

      if (
        path === "/__directory-admin/auth/confirm" &&
        request.method === "GET"
      ) {
        const tokenHash = url.searchParams.get("token_hash");
        const type = url.searchParams.get("type") || "email";
        if (!clientIp(request)) {
          await logAuthActivity(env, request, {
            event: "callback",
            outcome: "blocked",
            reason: "missing_ip",
          });
          return json(
            {
              error:
                "We could not verify your network address. Disable privacy relays or use another connection, then try again.",
            },
            403,
          );
        }
        if (!tokenHash) return magicLinkCallbackPage();
        try {
          const tokens = await supabaseJson(env, "/verify", {
            method: "POST",
            body: JSON.stringify({ token_hash: tokenHash, type }),
          });
          await acceptPendingInvitations(env, tokens.user);
          await logAuthActivity(env, request, {
            email: tokens.user?.email,
            userId: tokens.user?.id,
            event: "callback",
            outcome: "success",
          });
          return noCache(
            withCookies(
              Response.redirect(`${appUrl(env, request)}/?signed_in=1`, 302),
              sessionCookies(tokens),
            ),
          );
        } catch (error) {
          await logAuthActivity(env, request, {
            event: "callback",
            outcome: "failed",
            reason: "invalid_or_expired_token",
          }).catch(() => {});
          throw error;
        }
      }

      if (
        path === "/__directory-admin/auth/sign-out" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        return withCookies(json({ ok: true }), clearSessionCookies());
      }

      const session = await sessionFromRequest(request, env);
      if (!session)
        return withCookies(
          json({ error: "Authentication required." }, 401),
          clearSessionCookies(),
        );

      if (path === "/__directory-admin/profile" && request.method === "GET") {
        const profile = await profileFor(env, session.user.id);
        if (!profile)
          return json(
            {
              error:
                "Your profile is not ready yet. Contact an administrator to finish the profile setup.",
            },
            404,
          );
        return withCookies(
          json({ avatarUrl: profile.avatar_url || null }),
          session.cookies,
        );
      }

      if (
        path === "/__directory-admin/profile/avatar" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const profile = await profileFor(env, session.user.id);
        if (!profile)
          return json(
            {
              error:
                "Your profile is not ready yet. Contact an administrator to finish the profile setup.",
            },
            404,
          );
        const form = await request.formData();
        const avatar = form.get("avatar");
        const allowedTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
        if (
          !avatar ||
          typeof avatar.arrayBuffer !== "function" ||
          !allowedTypes.has(avatar.type) ||
          avatar.size > 2 * 1024 * 1024
        )
          return json(
            { error: "Upload a PNG, JPEG, or WebP image up to 2 MB." },
            400,
          );
        await supabaseStorage(
          env,
          `/object/profile-avatars/${encodeURIComponent(session.user.id)}/avatar`,
          {
            method: "POST",
            headers: { "Content-Type": avatar.type, "x-upsert": "true" },
            body: await avatar.arrayBuffer(),
          },
        );
        const avatarUrl = `${env.SUPABASE_URL.trim().replace(/\/$/, "")}/storage/v1/object/public/profile-avatars/${encodeURIComponent(session.user.id)}/avatar?v=${Date.now()}`;
        await supabaseDatabase(
          env,
          `/Profiles?id=eq.${encodeURIComponent(session.user.id)}`,
          {
            method: "PATCH",
            headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ avatar_url: avatarUrl }),
          },
        );
        return withCookies(json({ avatarUrl }), session.cookies);
      }

      const templateMatch = path.match(
        /^\/__directory-admin\/templates\/(email|whatsapp)$/,
      );
      if (templateMatch && ["GET", "PUT"].includes(request.method)) {
        if (request.method === "PUT" && !requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const channel = templateMatch[1];
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        if (request.method === "GET") {
          const templates = await supabaseDatabase(
            env,
            `/message_templates?select=id,content,is_html,is_arabic,updated_at&team_id=eq.${encodeURIComponent(activeTeamId)}&channel=eq.${channel}&limit=1`,
          );
          return withCookies(
            json({ template: templates[0] || null }),
            session.cookies,
          );
        }
        const nextTemplate = templatePayload(await payload(request), channel);
        if (!nextTemplate)
          return json(
            { error: "Provide valid template content and settings." },
            400,
          );
        const existing = await supabaseDatabase(
          env,
          `/message_templates?select=id&team_id=eq.${encodeURIComponent(activeTeamId)}&channel=eq.${channel}&limit=1`,
        );
        if (existing.length)
          await supabaseDatabase(
            env,
            `/message_templates?id=eq.${encodeURIComponent(existing[0].id)}&team_id=eq.${encodeURIComponent(activeTeamId)}`,
            {
              method: "PATCH",
              headers: { Prefer: "return=representation" },
              body: JSON.stringify({
                ...nextTemplate,
                updated_by: session.user.id,
              }),
            },
          );
        else
          await supabaseDatabase(env, "/message_templates", {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({
              ...nextTemplate,
              team_id: activeTeamId,
              channel,
              created_by: session.user.id,
              updated_by: session.user.id,
            }),
          });
        return withCookies(json({ ok: true }), session.cookies);
      }

      const recordMatch = path.match(
        /^\/__directory-admin\/(prospects|clients|client-payments|client-follow-ups|client-deliverables)\/([0-9a-f-]{36})$/i,
      );
      if (recordMatch && ["PATCH", "DELETE"].includes(request.method)) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const resource = recordMatch[1].toLowerCase();
        const recordId = recordMatch[2];
        const config = editableResources[resource];
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        const table = config.table(env);
        const records = await supabaseDatabase(
          env,
          `/${table}?select=id&id=eq.${encodeURIComponent(recordId)}&team_id=eq.${encodeURIComponent(activeTeamId)}&limit=1`,
        );
        if (!records.length)
          return json(
            { error: "Record not found in the active workspace." },
            404,
          );
        if (request.method === "PATCH") {
          const { changes } = await payload(request);
          const nextChanges = editableChanges(resource, changes);
          if (!nextChanges)
            return json(
              { error: "Provide one or more valid editable fields." },
              400,
            );
          if (resource === "prospects")
            nextChanges.updated_by = session.user.id;
          else nextChanges.updated_by = session.user.id;
          await supabaseDatabase(
            env,
            `/${table}?id=eq.${encodeURIComponent(recordId)}&team_id=eq.${encodeURIComponent(activeTeamId)}`,
            {
              method: "PATCH",
              headers: { Prefer: "return=minimal" },
              body: JSON.stringify(nextChanges),
            },
          );
          return withCookies(json({ ok: true }), session.cookies);
        }
        if (resource === "prospects") {
          const clients = await supabaseDatabase(
            env,
            `/clients?select=id&prospect_id=eq.${encodeURIComponent(recordId)}&team_id=eq.${encodeURIComponent(activeTeamId)}&limit=1`,
          );
          if (clients.length)
            return json(
              {
                error:
                  "Delete the linked client record before deleting this prospect.",
              },
              409,
            );
        }
        await supabaseDatabase(
          env,
          `/${table}?id=eq.${encodeURIComponent(recordId)}&team_id=eq.${encodeURIComponent(activeTeamId)}`,
          { method: "DELETE", headers: { Prefer: "return=minimal" } },
        );
        return withCookies(json({ ok: true }), session.cookies);
      }

      if (
        path === "/__directory-admin/client-settings" &&
        ["GET", "PUT"].includes(request.method)
      ) {
        if (request.method === "PUT" && !requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeMembership =
          memberships.find(
            (membership) => membership.team_id === profile?.active_team_id,
          ) || memberships[0];
        if (request.method === "GET") {
          const teams = await supabaseDatabase(
            env,
            `/teams?select=client_settings&id=eq.${encodeURIComponent(activeMembership.team_id)}&limit=1`,
          );
          return withCookies(
            json({
              settings:
                teams[0]?.client_settings &&
                typeof teams[0].client_settings === "object"
                  ? {
                      ...defaultClientSettings,
                      ...teams[0].client_settings,
                      invoiceTemplate: {
                        ...defaultClientSettings.invoiceTemplate,
                        ...(teams[0].client_settings.invoiceTemplate || {}),
                      },
                    }
                  : defaultClientSettings,
            }),
            session.cookies,
          );
        }
        if (!["owner", "admin"].includes(activeMembership?.role))
          return json(
            {
              error:
                "Only workspace owners and admins can update Client settings.",
            },
            403,
          );
        const settings = clientSettingsPayload(await payload(request));
        if (!settings)
          return json(
            {
              error:
                "Provide valid Client stages, payment defaults, and invoice template settings.",
            },
            400,
          );
        await supabaseDatabase(
          env,
          `/teams?id=eq.${encodeURIComponent(activeMembership.team_id)}`,
          {
            method: "PATCH",
            headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ client_settings: settings }),
          },
        );
        return withCookies(json({ settings }), session.cookies);
      }

      if (path === "/__directory-admin/stages" && request.method === "GET") {
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        const teams = await supabaseDatabase(
          env,
          `/teams?select=stage_definitions&id=eq.${encodeURIComponent(activeTeamId)}&limit=1`,
        );
        return withCookies(
          json({
            stages: Array.isArray(teams[0]?.stage_definitions)
              ? teams[0].stage_definitions
              : [],
          }),
          session.cookies,
        );
      }

      if (
        path === "/__directory-admin/scrape-keywords" &&
        ["GET", "PUT"].includes(request.method)
      ) {
        if (request.method === "PUT" && !requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeMembership =
          memberships.find(
            (membership) => membership.team_id === profile?.active_team_id,
          ) || memberships[0];
        if (request.method === "GET") {
          const teams = await supabaseDatabase(
            env,
            `/teams?select=scrape_keywords&id=eq.${encodeURIComponent(activeMembership.team_id)}&limit=1`,
          );
          return withCookies(
            json({
              keywords: Array.isArray(teams[0]?.scrape_keywords)
                ? teams[0].scrape_keywords
                : [],
            }),
            session.cookies,
          );
        }
        if (!["owner", "admin"].includes(activeMembership?.role))
          return json(
            {
              error:
                "Only workspace owners and admins can update scrape keywords.",
            },
            403,
          );
        const keywords = scrapeKeywordsPayload(await payload(request));
        if (!keywords)
          return json({ error: "Provide up to 100 unique keywords." }, 400);
        await supabaseDatabase(
          env,
          `/teams?id=eq.${encodeURIComponent(activeMembership.team_id)}`,
          {
            method: "PATCH",
            headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ scrape_keywords: keywords }),
          },
        );
        return withCookies(json({ keywords }), session.cookies);
      }

      if (path === "/__directory-admin/stages" && request.method === "PUT") {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const { stages } = await payload(request);
        if (
          !Array.isArray(stages) ||
          !stages.length ||
          stages.length > 30 ||
          stages.some(
            (stage) =>
              !stage ||
              typeof stage.id !== "string" ||
              !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
                stage.id,
              ) ||
              typeof stage.name !== "string" ||
              !stage.name.trim() ||
              stage.name.trim().length > 120,
          )
        )
          return json({ error: "Provide between 1 and 30 valid stages." }, 400);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeMembership =
          memberships.find(
            (membership) => membership.team_id === profile?.active_team_id,
          ) || memberships[0];
        if (!["owner", "admin"].includes(activeMembership?.role))
          return json(
            { error: "Only workspace owners and admins can update stages." },
            403,
          );
        const normalized = stages.map((stage) => ({
          id: stage.id,
          name: stage.name.trim(),
        }));
        if (
          new Set(normalized.map((stage) => stage.id)).size !==
          normalized.length
        )
          return json({ error: "Each stage must have a unique ID." }, 400);
        const teams = await supabaseDatabase(
          env,
          `/teams?select=stage_definitions&id=eq.${encodeURIComponent(activeMembership.team_id)}&limit=1`,
        );
        const existingStages = Array.isArray(teams[0]?.stage_definitions)
          ? teams[0].stage_definitions
          : [];
        if (existingStages.length >= 2) {
          const first = existingStages[0];
          const last = existingStages[existingStages.length - 1];
          const nextFirst = normalized[0];
          const nextLast = normalized[normalized.length - 1];
          if (
            !nextFirst ||
            !nextLast ||
            nextFirst.id !== first.id ||
            nextFirst.name !== first.name ||
            nextLast.id !== last.id ||
            nextLast.name !== last.name
          )
            return json(
              {
                error:
                  "The first To contact stage and final Client stage are protected.",
              },
              400,
            );
        }
        await supabaseDatabase(
          env,
          `/teams?id=eq.${encodeURIComponent(activeMembership.team_id)}`,
          {
            method: "PATCH",
            headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ stage_definitions: normalized }),
          },
        );
        return withCookies(json({ stages: normalized }), session.cookies);
      }

      if (
        path === "/__directory-admin/stages/ids" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const { names } = await payload(request);
        if (
          !Array.isArray(names) ||
          !names.length ||
          names.length > 30 ||
          names.some(
            (name) =>
              typeof name !== "string" ||
              !name.trim() ||
              name.trim().length > 120,
          )
        )
          return json(
            { error: "Provide between 1 and 30 valid stage names." },
            400,
          );
        return withCookies(
          json({
            stages: names.map((name) => ({
              id: crypto.randomUUID(),
              name: name.trim(),
            })),
          }),
          session.cookies,
        );
      }

      if (
        path === "/__directory-admin/cliniqpro-profile-deletion-requests" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const { prospectId } = await payload(request);
        if (
          typeof prospectId !== "string" ||
          !/^[0-9a-f-]{36}$/i.test(prospectId)
        ) return json({ error: "Provide a valid prospect." }, 400);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        ) ? profile.active_team_id : memberships[0]?.team_id;
        const prospects = await supabaseDatabase(
          env,
          `/${prospectTable(env)}?select=id,cliniqpro_url&id=eq.${encodeURIComponent(prospectId)}&team_id=eq.${encodeURIComponent(activeTeamId)}&limit=1`,
        );
        const cliniqproUrl = prospects[0]?.cliniqpro_url;
        if (typeof cliniqproUrl !== "string" || !cliniqproUrl.trim())
          return json({ error: "This prospect does not have a CliniqPro profile URL." }, 400);
        const existing = await supabaseDatabase(
          env,
          `/cliniqpro_profile_deletion_requests?select=id,status&prospect_id=eq.${encodeURIComponent(prospectId)}&team_id=eq.${encodeURIComponent(activeTeamId)}&limit=1`,
        );
        if (existing.length)
          return withCookies(json({ request: existing[0], existing: true }), session.cookies);
        const requests = await supabaseDatabase(
          env,
          "/cliniqpro_profile_deletion_requests",
          {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({ prospect_id: prospectId, team_id: activeTeamId, cliniqpro_url: cliniqproUrl.trim(), requested_by: session.user.id }),
          },
        );
        return withCookies(json({ request: requests[0], existing: false }), session.cookies);
      }

      if (
        path === "/__directory-admin/prospect-workflows/stage" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const { prospectId, stageId, completed } = await payload(request);
        if (
          typeof prospectId !== "string" ||
          !/^[0-9a-f-]{36}$/i.test(prospectId) ||
          typeof stageId !== "string" ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            stageId,
          ) ||
          typeof completed !== "boolean"
        )
          return json({ error: "The stage update is invalid." }, 400);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        const teams = await supabaseDatabase(
          env,
          `/teams?select=stage_definitions&id=eq.${encodeURIComponent(activeTeamId)}&limit=1`,
        );
        const stageDefinitions = Array.isArray(teams[0]?.stage_definitions)
          ? teams[0].stage_definitions
          : [];
        if (!stageDefinitions.some((stage) => stage?.id === stageId))
          return json(
            { error: "That stage is not available in this workspace." },
            400,
          );
        const clientStageId = stageDefinitions[stageDefinitions.length - 1]?.id;
        const prospects = await supabaseDatabase(
          env,
          `/prospects?select=id,title&id=eq.${encodeURIComponent(prospectId)}&team_id=eq.${encodeURIComponent(activeTeamId)}&limit=1`,
        );
        if (!prospects.length)
          return json(
            { error: "Prospect not found in the active workspace." },
            404,
          );
        const workflows = await supabaseDatabase(
          env,
          `/prospect_workflows?select=stage_states&prospect_id=eq.${encodeURIComponent(prospectId)}&limit=1`,
        );
        const selectedStageIndex = stageDefinitions.findIndex(
          (stage) => stage.id === stageId,
        );
        const stageStates = completed
          ? Object.fromEntries(
              stageDefinitions.map((stage, index) => [
                stage.id,
                index <= selectedStageIndex,
              ]),
            )
          : {
              ...(workflows[0]?.stage_states || {}),
              [stageId]: false,
            };
        await supabaseDatabase(
          env,
          "/prospect_workflows?on_conflict=prospect_id",
          {
            method: "POST",
            headers: {
              Prefer: "resolution=merge-duplicates,return=representation",
            },
            body: JSON.stringify({
              prospect_id: prospectId,
              team_id: activeTeamId,
              stage_states: stageStates,
              ...(workflows[0] ? {} : { created_by: session.user.id }),
              updated_by: session.user.id,
            }),
          },
        );
        let clientId = null;
        if (completed && stageId === clientStageId) {
          const name =
            String(prospects[0].title || "Unnamed client")
              .trim()
              .slice(0, 240) || "Unnamed client";
          const clients = await supabaseDatabase(
            env,
            "/clients?on_conflict=team_id,prospect_id",
            {
              method: "POST",
              headers: {
                Prefer: "resolution=ignore-duplicates,return=representation",
              },
              body: JSON.stringify({
                team_id: activeTeamId,
                prospect_id: prospectId,
                name,
                created_by: session.user.id,
                updated_by: session.user.id,
              }),
            },
          );
          clientId = clients[0]?.id || null;
        }
        return withCookies(
          json({ ok: true, stageStates, clientId }),
          session.cookies,
        );
      }

      if (
        path === "/__directory-admin/prospect-workflows/notes" &&
        ["PATCH", "DELETE"].includes(request.method)
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const { prospectId, noteId, note } = await payload(request);
        if (
          typeof prospectId !== "string" ||
          !/^[0-9a-f-]{36}$/i.test(prospectId) ||
          typeof noteId !== "string" ||
          !noteId.trim() ||
          noteId.length > 120 ||
          (request.method === "PATCH" &&
            (typeof note !== "string" || !note.trim() || note.trim().length > 5000))
        )
          return json({ error: "Provide a valid prospect note." }, 400);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        ) ? profile.active_team_id : memberships[0]?.team_id;
        const workflows = await supabaseDatabase(
          env,
          `/prospect_workflows?select=notes&prospect_id=eq.${encodeURIComponent(prospectId)}&team_id=eq.${encodeURIComponent(activeTeamId)}&limit=1`,
        );
        if (!workflows.length)
          return json({ error: "Prospect notes were not found." }, 404);
        const notes = Array.isArray(workflows[0].notes) ? workflows[0].notes : [];
        const noteIndex = notes.findIndex((entry) => entry?.id === noteId);
        if (noteIndex < 0) return json({ error: "Note not found." }, 404);
        const nextNotes = request.method === "PATCH"
          ? notes.map((entry, index) => index === noteIndex ? { ...entry, text: note.trim(), updated_at: new Date().toISOString() } : entry)
          : notes.filter((_, index) => index !== noteIndex);
        await supabaseDatabase(
          env,
          `/prospect_workflows?prospect_id=eq.${encodeURIComponent(prospectId)}&team_id=eq.${encodeURIComponent(activeTeamId)}`,
          { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ notes: nextNotes, updated_by: session.user.id }) },
        );
        return withCookies(json({ notes: nextNotes }), session.cookies);
      }

      if (
        path === "/__directory-admin/prospect-workflows/notes" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const { prospectId, note } = await payload(request);
        if (
          typeof prospectId !== "string" ||
          !/^[0-9a-f-]{36}$/i.test(prospectId) ||
          typeof note !== "string" ||
          !note.trim() ||
          note.trim().length > 5000
        )
          return json(
            { error: "Provide a prospect and a note up to 5,000 characters." },
            400,
          );
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        const prospects = await supabaseDatabase(
          env,
          `/${prospectTable(env)}?select=id&id=eq.${encodeURIComponent(prospectId)}&team_id=eq.${encodeURIComponent(activeTeamId)}&limit=1`,
        );
        if (!prospects.length)
          return json(
            { error: "Prospect not found in the active workspace." },
            404,
          );
        const workflows = await supabaseDatabase(
          env,
          `/prospect_workflows?select=notes&prospect_id=eq.${encodeURIComponent(prospectId)}&team_id=eq.${encodeURIComponent(activeTeamId)}&limit=1`,
        );
        const existingNotes = Array.isArray(workflows[0]?.notes)
          ? workflows[0].notes
          : typeof workflows[0]?.notes === "string" && workflows[0].notes.trim()
            ? [{ id: "legacy-note", text: workflows[0].notes.trim() }]
            : [];
        const notes = [
          ...existingNotes,
          {
            id: crypto.randomUUID(),
            text: note.trim(),
            created_at: new Date().toISOString(),
            created_by: session.user.id,
          },
        ];
        await supabaseDatabase(
          env,
          "/prospect_workflows?on_conflict=prospect_id",
          {
            method: "POST",
            headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
            body: JSON.stringify({
              prospect_id: prospectId,
              team_id: activeTeamId,
              notes,
              ...(workflows[0] ? {} : { created_by: session.user.id }),
              updated_by: session.user.id,
            }),
          },
        );
        return withCookies(json({ notes }), session.cookies);
      }

      if (
        path === "/__directory-admin/prospect-workflows/pause" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const { prospectId, paused } = await payload(request);
        if (
          typeof prospectId !== "string" ||
          !/^[0-9a-f-]{36}$/i.test(prospectId) ||
          typeof paused !== "boolean"
        )
          return json({ error: "The pause update is invalid." }, 400);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        const prospects = await supabaseDatabase(
          env,
          `/${prospectTable(env)}?select=id&id=eq.${encodeURIComponent(prospectId)}&team_id=eq.${encodeURIComponent(activeTeamId)}&limit=1`,
        );
        if (!prospects.length)
          return json(
            { error: "Prospect not found in the active workspace." },
            404,
          );
        const workflows = await supabaseDatabase(
          env,
          `/prospect_workflows?select=prospect_id&prospect_id=eq.${encodeURIComponent(prospectId)}&team_id=eq.${encodeURIComponent(activeTeamId)}&limit=1`,
        );
        await supabaseDatabase(
          env,
          "/prospect_workflows?on_conflict=prospect_id",
          {
            method: "POST",
            headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
            body: JSON.stringify({
              prospect_id: prospectId,
              team_id: activeTeamId,
              is_paused: paused,
              paused_at: paused ? new Date().toISOString() : null,
              ...(workflows[0] ? {} : { created_by: session.user.id }),
              updated_by: session.user.id,
            }),
          },
        );
        return withCookies(json({ ok: true, isPaused: paused }), session.cookies);
      }

      const prospectDeleteMatch = path.match(
        /^\/__directory-admin\/prospects\/([0-9a-f-]{36})$/i,
      );
      if (prospectDeleteMatch && request.method === "DELETE") {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        const deleted = await supabaseDatabase(
          env,
          `/${prospectTable(env)}?id=eq.${encodeURIComponent(prospectDeleteMatch[1])}&team_id=eq.${encodeURIComponent(activeTeamId)}`,
          {
            method: "DELETE",
            headers: { Prefer: "return=representation" },
          },
        );
        if (!deleted.length)
          return json(
            { error: "Prospect not found in the active workspace." },
            404,
          );
        return withCookies(json({ ok: true }), session.cookies);
      }

      if (path === "/__directory-admin/teams" && request.method === "GET") {
        await acceptPendingInvitations(env, session.user);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        return withCookies(
          json({
            teams: memberships.map((membership) => ({
              id: membership.team_id,
              name: membership.teams?.name || "Untitled workspace",
              role: membership.role,
            })),
            activeTeamId:
              profile?.active_team_id || memberships[0]?.team_id || null,
          }),
          session.cookies,
        );
      }

      if (
        path === "/__directory-admin/teams/active" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const { teamId } = await payload(request);
        const memberships = await membershipsFor(env, session.user.id);
        if (
          typeof teamId !== "string" ||
          !memberships.some((membership) => membership.team_id === teamId)
        )
          return json(
            { error: "You do not have access to that workspace." },
            403,
          );
        await supabaseDatabase(
          env,
          `/Profiles?id=eq.${encodeURIComponent(session.user.id)}`,
          {
            method: "PATCH",
            headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ active_team_id: teamId }),
          },
        );
        return withCookies(
          json({ ok: true, activeTeamId: teamId }),
          session.cookies,
        );
      }

      if (
        path === "/__directory-admin/teams/invitations" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const { email, role } = await payload(request);
        const invitee = normalizeEmail(email);
        if (!/^\S+@\S+\.\S+$/.test(invitee))
          return json({ error: "Enter a valid email address." }, 400);
        if (!["admin", "member"].includes(role))
          return json({ error: "Choose a valid workspace role." }, 400);
        const profile = await profileFor(env, session.user.id);
        const memberships = await ensureWorkspace(env, session.user);
        const activeMembership =
          memberships.find(
            (membership) => membership.team_id === profile?.active_team_id,
          ) || memberships[0];
        if (
          !activeMembership ||
          !["owner", "admin"].includes(activeMembership.role)
        )
          return json(
            { error: "Only workspace owners and admins can invite teammates." },
            403,
          );
        const invitations = await supabaseDatabase(
          env,
          "/team_invitations?on_conflict=team_id,email",
          {
            method: "POST",
            headers: {
              Prefer: "resolution=merge-duplicates,return=representation",
            },
            body: JSON.stringify({
              team_id: activeMembership.team_id,
              email: invitee,
              role,
              invited_by: session.user.id,
              invited_at: new Date().toISOString(),
              accepted_at: null,
              revoked_at: null,
            }),
          },
        );
        const invitation = invitations[0];
        try {
          await supabaseJson(env, "/invite", {
            method: "POST",
            body: JSON.stringify({
              email: invitee,
              data: {
                team_id: activeMembership.team_id,
                invitation_id: invitation?.id,
              },
              redirect_to: `${appUrl(env, request)}/__directory-admin/auth/confirm`,
            }),
          });
        } catch (error) {
          throw new Error(
            error.message || "Could not send the invitation email.",
          );
        }
        return withCookies(json({ ok: true }), session.cookies);
      }

      if (path === "/__directory-admin/places" && request.method === "GET") {
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        if (!activeTeamId)
          return withCookies(
            json({
              places: [],
              total: 0,
              page: 1,
              pageSize: queryNumber(url.searchParams.get("pageSize"), 25, 100),
            }),
            session.cookies,
          );
        return withCookies(
          json(await supabasePractices(env, url, activeTeamId)),
          session.cookies,
        );
      }

      if (
        path === "/__directory-admin/prospect-categories" &&
        request.method === "GET"
      ) {
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        return withCookies(
          json({
            categories: activeTeamId
              ? await prospectCategories(env, activeTeamId)
              : [],
          }),
          session.cookies,
        );
      }

      if (
        path === "/__directory-admin/prospect-cities" &&
        request.method === "GET"
      ) {
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        return withCookies(
          json({ cities: activeTeamId ? await prospectCities(env, activeTeamId) : [] }),
          session.cookies,
        );
      }

      if (
        path === "/__directory-admin/places/import" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const records = importRecords(
          await payload(request),
          new Set([
            "title",
            "city",
            "categoryName",
            "address",
            "phone",
            "email",
            "website",
            "cliniqpro_url",
            "description",
          ]),
        );
        if (records.some((record) => !record.title))
          return json(
            { error: "Map a business name for every prospect." },
            400,
          );
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        if (!activeTeamId)
          return json({ error: "No active workspace is available." }, 403);
        await insertImportedRecords(
          env,
          prospectTable(env),
          records.map((record) => ({
            ...record,
            team_id: activeTeamId,
            created_by: session.user.id,
            updated_by: session.user.id,
          })),
        );
        return withCookies(
          json({ ok: true, imported: records.length }),
          session.cookies,
        );
      }

      if (path === "/__directory-admin/appointment-requests" && request.method === "GET") {
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const teamId = memberships.some((membership) => membership.team_id === profile?.active_team_id)
          ? profile.active_team_id : memberships[0]?.team_id;
        if (!teamId) return withCookies(json({ requests: [], total: 0, page: 1, pageSize: 25 }), session.cookies);
        return withCookies(json(await supabaseAppointmentRequests(env, url, teamId)), session.cookies);
      }

      if (path === "/__directory-admin/prospect-profile-kpis" && request.method === "GET") {
        const prospectId = url.searchParams.get("prospectId") || "";
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(prospectId)) return json({ error: "Provide a valid prospect." }, 400);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const teamId = memberships.some((membership) => membership.team_id === profile?.active_team_id)
          ? profile.active_team_id : memberships[0]?.team_id;
        if (!teamId) return json({ error: "No active workspace is available." }, 403);
        const prospects = await supabaseDatabase(env, `/${prospectTable(env)}?select=id,cliniqpro_url&id=eq.${encodeURIComponent(prospectId)}&team_id=eq.${encodeURIComponent(teamId)}&limit=1`);
        if (!prospects.length) return withCookies(json({ error: "Prospect not found in the active workspace." }, 404), session.cookies);
        let profilePath = "";
        try {
          const profileUrl = new URL(prospects[0].cliniqpro_url);
          if (["http:", "https:"].includes(profileUrl.protocol) && ["cliniqpro.ma", "www.cliniqpro.ma"].includes(profileUrl.hostname.toLowerCase()))
            profilePath = decodeURIComponent(profileUrl.pathname).replace(/^\/+|\/+$/g, "");
        } catch { /* No valid public profile has been linked yet. */ }
        if (!profilePath || profilePath.length > 512) return withCookies(json({ linked: false }), session.cookies);
        const metrics = await supabaseDatabase(env, "/rpc/practice_profile_kpis", { method: "POST", body: JSON.stringify({ profile_path: profilePath }) });
        if (!metrics || typeof metrics !== "object" || Array.isArray(metrics)) throw new Error("Profile analytics is temporarily unavailable.");
        return withCookies(json({ linked: true, metrics }), session.cookies);
      }

      if (
        path === "/__directory-admin/intake-leads" &&
        request.method === "GET"
      ) {
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        if (!activeTeamId)
          return withCookies(
            json({
              leads: [],
              total: 0,
              page: 1,
              pageSize: queryNumber(url.searchParams.get("pageSize"), 25, 100),
            }),
            session.cookies,
          );
        return withCookies(
          json(await supabaseIntakeLeads(env, url, activeTeamId)),
          session.cookies,
        );
      }

      const intakeLeadMatch = path.match(/^\/__directory-admin\/intake-leads\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
      if (intakeLeadMatch && ["PATCH", "DELETE"].includes(request.method)) {
        if (!requestIsSameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const teamId = memberships.some((membership) => membership.team_id === profile?.active_team_id)
          ? profile.active_team_id : memberships[0]?.team_id;
        if (!teamId) return json({ error: "No active workspace is available." }, 403);
        const leadPath = `/intake_leads?id=eq.${encodeURIComponent(intakeLeadMatch[1])}&team_id=eq.${encodeURIComponent(teamId)}`;
        let changes;
        if (request.method === "PATCH") {
          ({ changes } = await payload(request));
          const allowed = new Set(["name", "phone_number", "email", "specialty", "practice_status", "form_label", "form_url", "platform", "other_fields"]);
          if (!changes || typeof changes !== "object" || Array.isArray(changes) || !Object.keys(changes).length || JSON.stringify(changes).length > 100000 || Object.keys(changes).some((field) => !allowed.has(field)))
            return json({ error: "Provide valid lead details." }, 400);
          const nullable = new Set(["name", "phone_number", "email", "specialty", "practice_status", "form_label"]);
          for (const [field, value] of Object.entries(changes)) {
            if (field === "other_fields") {
              if (!value || typeof value !== "object" || Array.isArray(value)) return json({ error: "Other fields must be a JSON object." }, 400);
            } else if ((value === null && !nullable.has(field)) || (value !== null && (typeof value !== "string" || value.length > (field === "form_url" ? 2048 : field === "platform" ? 100 : 10000)))) {
              return json({ error: "Provide valid lead details." }, 400);
            } else if (typeof value === "string") {
              changes[field] = value.trim();
              if (nullable.has(field) && !changes[field]) changes[field] = null;
            }
          }
          if (Object.hasOwn(changes, "form_url")) {
            try { if (!["http:", "https:"].includes(new URL(changes.form_url).protocol)) throw new Error(); }
            catch { return json({ error: "Form URL must be an HTTP or HTTPS URL." }, 400); }
          }
          if (Object.hasOwn(changes, "platform") && !changes.platform) return json({ error: "Platform is required." }, 400);
        }
        const records = await supabaseDatabase(env, leadPath, {
          method: request.method,
          headers: { Prefer: "return=representation" },
          ...(changes ? { body: JSON.stringify(changes) } : {}),
        });
        if (!Array.isArray(records) || !records.length) return withCookies(json({ error: "Lead not found in the active workspace." }, 404), session.cookies);
        return withCookies(json(request.method === "PATCH" ? { lead: records[0] } : { ok: true }), session.cookies);
      }

      if (
        ["/__directory-admin/intake-leads/stage", "/__directory-admin/intake-leads/notes"].includes(path) &&
        (path.endsWith("/stage") ? request.method === "POST" : ["POST", "PATCH", "DELETE"].includes(request.method))
      ) {
        if (!requestIsSameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
        const input = await payload(request);
        const { leadId, stageId, noteId, note } = input;
        if (typeof leadId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(leadId))
          return json({ error: "Provide a valid lead." }, 400);
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const teamId = memberships.some((membership) => membership.team_id === profile?.active_team_id)
          ? profile.active_team_id : memberships[0]?.team_id;
        if (!teamId) return json({ error: "No active workspace is available." }, 403);
        const leadPath = `/intake_leads?id=eq.${encodeURIComponent(leadId)}&team_id=eq.${encodeURIComponent(teamId)}`;
        const leads = await supabaseDatabase(env, `${leadPath}&select=id,stage_states,notes&limit=1`);
        if (!leads.length) return json({ error: "Lead not found in the active workspace." }, 404);
        let changes;
        if (path.endsWith("/stage")) {
          if (typeof stageId !== "string") return json({ error: "Provide a valid stage." }, 400);
          const stages = await prospectStages(env, teamId);
          const selectedIndex = stages.findIndex((stage) => stage.id === stageId);
          if (selectedIndex < 0) return json({ error: "That stage is not available in this workspace." }, 400);
          changes = { stage_states: Object.fromEntries(stages.map((stage, index) => [stage.id, index <= selectedIndex])) };
        } else {
          if (request.method !== "DELETE" && (typeof note !== "string" || !note.trim() || note.trim().length > 5000))
            return json({ error: "Provide a note up to 5,000 characters." }, 400);
          if (request.method !== "POST" && (typeof noteId !== "string" || !noteId.trim() || noteId.length > 120))
            return json({ error: "Provide a valid note." }, 400);
          const notes = Array.isArray(leads[0].notes) ? leads[0].notes : [];
          if (request.method !== "POST" && !notes.some((entry) => entry?.id === noteId))
            return json({ error: "Note not found." }, 404);
          changes = { notes: request.method === "POST"
            ? [...notes, { id: crypto.randomUUID(), text: note.trim(), created_at: new Date().toISOString(), created_by: session.user.id }]
            : request.method === "PATCH"
              ? notes.map((entry) => entry?.id === noteId ? { ...entry, text: note.trim(), updated_at: new Date().toISOString() } : entry)
              : notes.filter((entry) => entry?.id !== noteId) };
        }
        await supabaseDatabase(env, leadPath, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(changes) });
        return withCookies(json(changes), session.cookies);
      }

      if (
        path === "/__directory-admin/intake-leads/import" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const records = importLeadRecords(await payload(request));
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        if (!activeTeamId)
          return json({ error: "No active workspace is available." }, 403);
        await insertImportedRecords(
          env,
          "intake_leads",
          records.map((record) => ({ ...record, team_id: activeTeamId })),
        );
        return withCookies(
          json({ ok: true, imported: records.length }),
          session.cookies,
        );
      }

      if (
        path === "/__directory-admin/scrapes/create" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const input = scrapeRequestPayload(await payload(request));
        if (!input)
          return json(
            {
              error:
                "Choose a country, city, 1–20 keywords, and a maximum from 1 to 1,000 places.",
            },
            400,
          );
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeMembership =
          memberships.find(
            (membership) => membership.team_id === profile?.active_team_id,
          ) || memberships[0];
        if (!activeMembership)
          return json({ error: "No active workspace is available." }, 403);
        const cooldownKey = claimScrapeRequestCooldown(
          activeMembership.team_id,
          session.user.id,
        );
        let scrapeRequest;
        try {
          scrapeRequest = await createScrapeRequest(
            env,
            input,
            activeMembership.team_id,
            session.user.id,
          );
          await logAuthActivity(env, request, {
            email: session.user.email,
            userId: session.user.id,
            teamId: activeMembership.team_id,
            scrapeRequestId: scrapeRequest.id,
            event: "scrape_launched",
            outcome: "success",
          });
          const result = await requestScrape(
            env,
            input,
            activeMembership.team_id,
            session.user.id,
            scrapeRequest.id,
          );
          await setScrapeRequestStatus(env, scrapeRequest.id, "accepted").catch(
            () => {},
          );
          return withCookies(
            json({
              ok: true,
              result,
              requestId: scrapeRequest.id,
              startedAt: scrapeRequest.created_at,
            }),
            session.cookies,
          );
        } catch (error) {
          scrapeRequestCooldowns.delete(cooldownKey);
          if (scrapeRequest?.id)
            await setScrapeRequestStatus(
              env,
              scrapeRequest.id,
              "webhook_failed",
            ).catch(() => {});
          throw error;
        }
      }

      if (
        path === "/__directory-admin/copywriting/generate" &&
        request.method === "POST"
      ) {
        if (!requestIsSameOrigin(request))
          return json({ error: "Request origin is not allowed." }, 403);
        const input = copywritingRequestPayload(await payload(request));
        if (!input)
          return json(
            { error: "Choose a writing type and add a brief." },
            400,
          );
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeMembership =
          memberships.find(
            (membership) => membership.team_id === profile?.active_team_id,
          ) || memberships[0];
        if (!activeMembership)
          return json({ error: "No active workspace is available." }, 403);
        const result = await requestCopywriting(
          env,
          input,
          activeMembership.team_id,
          session.user.id,
        );
        const content = copywritingContent(result);
        if (!content)
          return json(
            { error: "The copywriting webhook returned no draft content." },
            502,
          );
        return withCookies(json({ content }), session.cookies);
      }

      if (
        path === "/__directory-admin/scrapes/latest" &&
        request.method === "GET"
      ) {
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        if (!activeTeamId)
          return withCookies(json({ prospects: [] }), session.cookies);
        return withCookies(
          json(
            await recentScrapeProspects(
              env,
              activeTeamId,
              session.user.id,
              url.searchParams.get("requestId"),
            ),
          ),
          session.cookies,
        );
      }

      if (
        path === "/__directory-admin/scrapes/history" &&
        request.method === "GET"
      ) {
        const memberships = await ensureWorkspace(env, session.user);
        const profile = await profileFor(env, session.user.id);
        const activeTeamId = memberships.some(
          (membership) => membership.team_id === profile?.active_team_id,
        )
          ? profile.active_team_id
          : memberships[0]?.team_id;
        if (!activeTeamId)
          return withCookies(json({ requests: [] }), session.cookies);
        return withCookies(
          json(await scrapeHistory(env, activeTeamId, session.user.id)),
          session.cookies,
        );
      }

      return json({ error: "Not found." }, 404);
    } catch (error) {
      return json(
        { error: error instanceof Error ? error.message : "Internal error." },
        error?.status || 500,
      );
    }
  },
};
