import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.js";

test("lead mutations validate input and stay within the active workspace", async () => {
  const originalFetch = globalThis.fetch;
  const team = "22222222-2222-4222-8222-222222222222";
  const leadId = "11111111-1111-4111-8111-111111111111";
  const otherId = "33333333-3333-4333-8333-333333333333";
  let lead = { id: leadId, team_id: team, name: "Original", notes: [{ id: "note", text: "Keep" }], stage_states: { stage: true }, other_fields: { source: "form" } };
  const env = { SUPABASE_URL: "https://database.example", SUPABASE_SECRET_KEY: "test-key" };
  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(input);
    if (url.pathname === "/auth/v1/user") return Response.json({ id: "user", email: "test@example.com" });
    if (url.pathname === "/rest/v1/team_members") return Response.json([{ team_id: team }]);
    if (url.pathname === "/rest/v1/Profiles") return Response.json([{ id: "user", active_team_id: team }]);
    if (url.pathname === "/rest/v1/intake_leads") {
      assert.equal(url.searchParams.get("team_id"), `eq.${team}`);
      if (!lead || url.searchParams.get("id") !== `eq.${lead.id}`) return Response.json([]);
      if (options.method === "PATCH") {
        lead = { ...lead, ...JSON.parse(options.body) };
        return Response.json([lead]);
      }
      if (options.method === "DELETE") { const deleted = lead; lead = null; return Response.json([deleted]); }
    }
    throw new Error(`Unexpected request: ${url.pathname}`);
  };
  const call = (id, method, body, origin = "https://app.example") => worker.fetch(new Request(`https://app.example/__directory-admin/intake-leads/${id}`, {
    method, headers: { cookie: "scrapingma_access=test", origin, "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }), env);
  try {
    const anonymous = await worker.fetch(new Request(`https://app.example/__directory-admin/intake-leads/${leadId}`, { method: "DELETE" }), env);
    assert.equal(anonymous.status, 401);
    assert.equal((await call(leadId, "PATCH", { changes: { team_id: "other" } })).status, 400);
    assert.equal((await call(leadId, "PATCH", { changes: { notes: [] } })).status, 400);
    assert.equal((await call(leadId, "PATCH", { changes: { other_fields: [] } })).status, 400);
    assert.equal((await call(leadId, "PATCH", { changes: { form_url: "javascript:alert(1)" } })).status, 400);
    assert.equal((await call(leadId, "DELETE", null, "https://other.example")).status, 403);
    assert.equal((await call(otherId, "DELETE")).status, 404);
    const updated = await call(leadId, "PATCH", { changes: { name: " Updated ", other_fields: { interest: "demo" } } });
    assert.equal(updated.status, 200);
    assert.equal((await updated.json()).lead.name, "Updated");
    assert.deepEqual(lead.notes, [{ id: "note", text: "Keep" }]);
    assert.deepEqual(lead.stage_states, { stage: true });
    const cleared = await call(leadId, "PATCH", { changes: { form_url: "", platform: "", name: "" } });
    assert.equal(cleared.status, 200);
    assert.equal(lead.form_url, null);
    assert.equal(lead.platform, null);
    assert.equal(lead.name, null);
    assert.equal((await call(leadId, "DELETE")).status, 200);
    assert.equal((await call(leadId, "DELETE")).status, 404);
  } finally { globalThis.fetch = originalFetch; }
});
