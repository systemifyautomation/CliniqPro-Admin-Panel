var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker/index.js
var cookieOptions = "HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=604800";
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });
}
__name(json, "json");
function readCookies(request) {
  return Object.fromEntries((request.headers.get("Cookie") || "").split(";").map((item) => item.trim().split(/=(.*)/s)).filter(([key]) => key).map(([key, value]) => [key, decodeURIComponent(value || "")]));
}
__name(readCookies, "readCookies");
function sessionCookies(tokens) {
  if (!tokens?.access_token || !tokens?.refresh_token) return [];
  return [
    `cliniqpro_access=${encodeURIComponent(tokens.access_token)}; ${cookieOptions}`,
    `cliniqpro_refresh=${encodeURIComponent(tokens.refresh_token)}; ${cookieOptions}`
  ];
}
__name(sessionCookies, "sessionCookies");
function clearSessionCookies() {
  return ["cliniqpro_access=; HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=0", "cliniqpro_refresh=; HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=0"];
}
__name(clearSessionCookies, "clearSessionCookies");
function withCookies(response, cookies) {
  const headers = new Headers(response.headers);
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
__name(withCookies, "withCookies");
function requestIsSameOrigin(request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}
__name(requestIsSameOrigin, "requestIsSameOrigin");
function appUrl(env) {
  const value = env.APP_URL?.trim().replace(/\/$/, "");
  if (!value) throw new Error("APP_URL is not configured.");
  const parsed = new URL(value);
  if (parsed.protocol !== "https:") throw new Error("APP_URL must use HTTPS.");
  return parsed.origin;
}
__name(appUrl, "appUrl");
async function payload(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}
__name(payload, "payload");
async function supabase(env, path, options = {}) {
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key) throw new Error("Authentication is temporarily unavailable. Please contact the administrator.");
  return fetch(`${url}/auth/v1${path}`, {
    ...options,
    headers: { apikey: key, "Content-Type": "application/json", ...options.headers || {} }
  });
}
__name(supabase, "supabase");
async function supabaseJson(env, path, options = {}) {
  const response = await supabase(env, path, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.msg || body.message || "Could not reach Supabase.");
  return body;
}
__name(supabaseJson, "supabaseJson");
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
__name(sessionFromRequest, "sessionFromRequest");
function publicUser(user) {
  return { id: user.id, email: user.email, metadata: user.user_metadata || {} };
}
__name(publicUser, "publicUser");
function placeList(payload2) {
  const places = Array.isArray(payload2) ? payload2 : ["practices", "places", "items", "results", "data"].map((key) => payload2?.[key]).find(Array.isArray);
  if (!places) throw new Error("The places webhook must return a JSON list.");
  return places.map((place) => place?.json && typeof place.json === "object" ? place.json : place).filter((place) => place && typeof place === "object");
}
__name(placeList, "placeList");
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      if (!path.startsWith("/__directory-admin/")) return env.ASSETS.fetch(request);
      if (path === "/__directory-admin/auth/session" && request.method === "GET") {
        const session2 = await sessionFromRequest(request, env);
        return withCookies(json({ user: session2 ? publicUser(session2.user) : null }), session2?.cookies || (readCookies(request).cliniqpro_access ? clearSessionCookies() : []));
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
        const response = await fetch(env.N8N_SCRAPED_PLACES_WEBHOOK_URL, { headers: { Accept: "application/json", ...env.N8N_WEBHOOK_SECRET ? { "X-Cliniqpro-Webhook-Secret": env.N8N_WEBHOOK_SECRET } : {} } });
        const raw = await response.text();
        if (!response.ok) throw new Error(`The places webhook returned ${response.status}.`);
        return withCookies(json({ places: placeList(JSON.parse(raw)) }), session.cookies);
      }
      return json({ error: "Not found." }, 404);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "Internal error." }, 500);
    }
  }
};

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-TrefHv/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-TrefHv/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
