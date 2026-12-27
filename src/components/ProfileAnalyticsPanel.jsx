import { useEffect, useState } from "react";

const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const format = (value) => number(value).toLocaleString();

export default function ProfileAnalyticsPanel({ prospectId, profileUrl }) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true });
    const params = new URLSearchParams({ prospectId });
    fetch(`/__directory-admin/prospect-profile-kpis?${params}`, { headers: { Accept: "application/json" }, cache: "no-store", signal: controller.signal })
      .then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error || "Analytics unavailable."); return body; })
      .then((body) => setState(body))
      .catch((error) => { if (error.name !== "AbortError") setState({ error: true }); });
    return () => controller.abort();
  }, [prospectId, profileUrl]);
  const metrics = state.metrics || {};
  const views = number(metrics.views);
  const previousViews = number(metrics.previous_views);
  const visitorCount = views > 0 && number(metrics.views_with_visitor_id) === 0 ? "—" : format(metrics.estimated_visitors);
  const comparison = previousViews ? `${Math.round((views - previousViews) / previousViews * 100)}% vs. previous 30 days` : "No views in previous 30 days";
  return <section className="profile-analytics" aria-label="Profile visitor analytics">
    <header><div><h3>Profile activity</h3><p>Last 30 days · rolling period</p></div></header>
    {state.loading ? <p role="status">Loading profile activity…</p> : state.error ? <p role="status">Profile activity is temporarily unavailable.</p> : !state.linked ? <p>No CliniqPro profile is linked to this prospect.</p> : <>
      <div className="profile-analytics-grid">
        <article><span>Profile views</span><strong>{format(views)}</strong><small>{comparison}</small></article>
        <article><span>Estimated visitors</span><strong>{visitorCount}</strong><small>Distinct recorded IP hashes</small></article>
        <article><span>Contact clicks</span><strong>{format(number(metrics.call_clicks) + number(metrics.whatsapp_opens))}</strong><small>{format(metrics.call_clicks)} calls · {format(metrics.whatsapp_opens)} WhatsApp opens</small></article>
      </div>
      <p>{format(metrics.form_starts)} form start(s). Visitors are estimated from recorded IP hashes and may be undercounted when hashes are unavailable or networks are shared. Contact clicks are not confirmed conversations.</p>
    </>}
  </section>;
}
