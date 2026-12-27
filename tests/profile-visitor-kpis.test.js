import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.js";

test("profile KPIs use the active workspace's prospect URL and expose aggregates only", async () => {
  const originalFetch = globalThis.fetch;
  const prospectId = "11111111-1111-4111-8111-111111111111";
  const teamId = "22222222-2222-4222-8222-222222222222";
  const env = { SUPABASE_URL: "https://database.example", SUPABASE_SECRET_KEY: "test-key" };
  let profileUrl = "https://www.cliniqpro.ma/tetouan/dermatologie/example/?utm=test";
  let exists = true;
  let rpcCalls = 0;
  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(input);
    if (url.pathname === "/auth/v1/user") return Response.json({ id: "user", email: "test@example.com" });
    if (url.pathname === "/rest/v1/team_members") return Response.json([{ team_id: teamId }]);
    if (url.pathname === "/rest/v1/Profiles") return Response.json([{ id: "user", active_team_id: teamId }]);
    if (url.pathname === "/rest/v1/prospects") {
      assert.equal(url.searchParams.get("id"), `eq.${prospectId}`);
      assert.equal(url.searchParams.get("team_id"), `eq.${teamId}`);
      return Response.json(exists ? [{ id: prospectId, cliniqpro_url: profileUrl }] : []);
    }
    if (url.pathname === "/rest/v1/rpc/practice_profile_kpis") {
      rpcCalls += 1;
      assert.deepEqual(JSON.parse(options.body), { profile_path: "tetouan/dermatologie/example" });
      return Response.json({ views: 5, estimated_visitors: 3 });
    }
    throw new Error(`Unexpected request: ${url.pathname}`);
  };
  const call = (id, cookie = "scrapingma_access=test") => worker.fetch(new Request(`https://app.example/__directory-admin/prospect-profile-kpis?prospectId=${id}`, { headers: { cookie } }), env);
  try {
    assert.equal((await call(prospectId, "")).status, 401);
    assert.equal((await call("invalid")).status, 400);
    const response = await call(prospectId);
    assert.deepEqual(await response.json(), { linked: true, metrics: { views: 5, estimated_visitors: 3 } });
    exists = false;
    assert.equal((await call(prospectId)).status, 404);
    exists = true;
    profileUrl = "https://example.com/tetouan/dermatologie/example";
    assert.deepEqual(await (await call(prospectId)).json(), { linked: false });
    assert.equal(rpcCalls, 1);
  } finally { globalThis.fetch = originalFetch; }
});
