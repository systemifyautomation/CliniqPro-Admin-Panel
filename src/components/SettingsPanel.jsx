import { useEffect, useRef, useState } from "react";
import { PrimaryTextButton, SecondaryTextButton } from "./Buttons";

const defaultClientSettings = { stages: ["Onboarding", "Active", "Paused", "Completed"], currency: "MAD", paymentTermsDays: 30, invoiceTemplate: { prefix: "INV", dueNote: "Payment is due within 30 days.", footer: "Thank you for your business." } };

export default function SettingsPanel({ avatar, onUpload, stages, onSaveStages, onDirtyChange, teams = [], activeTeamId, onSwitchTeam, onInvite }) {
  const input = useRef(null);
  const [draft, setDraft] = useState(stages);
  const [loadedTeams, setLoadedTeams] = useState([]);
  const [loadedActiveTeamId, setLoadedActiveTeamId] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const [inviteState, setInviteState] = useState("");
  const [stageState, setStageState] = useState("");
  const [savingStages, setSavingStages] = useState(false);
  const [draggingId, setDraggingId] = useState("");
  const [dragOverId, setDragOverId] = useState("");
  const [clientSettings, setClientSettings] = useState(defaultClientSettings);
  const [savedClientSettings, setSavedClientSettings] = useState(defaultClientSettings);
  const [clientSettingsState, setClientSettingsState] = useState("");
  const [scrapeKeywords, setScrapeKeywords] = useState([]);
  const [scrapeKeywordInput, setScrapeKeywordInput] = useState("");
  const [scrapeKeywordState, setScrapeKeywordState] = useState("");
  const [keywordSuggestionsExpanded, setKeywordSuggestionsExpanded] = useState(false);

  useEffect(() => setDraft(stages), [stages]);
  useEffect(() => {
    const dirty = JSON.stringify(draft) !== JSON.stringify(stages) || JSON.stringify(clientSettings) !== JSON.stringify(savedClientSettings);
    onDirtyChange?.(dirty);
    window.dispatchEvent(new CustomEvent("settings-dirty-change", { detail: dirty }));
  }, [clientSettings, draft, onDirtyChange, savedClientSettings, stages]);
  useEffect(() => {
    if (teams.length) return;
    fetch("/__directory-admin/teams", { headers: { Accept: "application/json" }, cache: "no-store" }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      return body;
    }).then((body) => {
      setLoadedTeams(body.teams || []);
      setLoadedActiveTeamId(body.activeTeamId || "");
    }).catch((error) => setInviteState(error.message || "Could not load workspaces."));
  }, [teams.length]);
  useEffect(() => {
    fetch("/__directory-admin/client-settings", { headers: { Accept: "application/json" }, cache: "no-store" }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      return body.settings;
    }).then((settings) => {
      const next = { ...defaultClientSettings, ...settings, invoiceTemplate: { ...defaultClientSettings.invoiceTemplate, ...(settings?.invoiceTemplate || {}) } };
      setClientSettings(next);
      setSavedClientSettings(next);
    }).catch((error) => setClientSettingsState(error.message || "Could not load Client settings."));
  }, []);
  useEffect(() => { fetch("/__directory-admin/scrape-keywords", { headers: { Accept: "application/json" }, cache: "no-store" }).then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error); return body.keywords; }).then(setScrapeKeywords).catch((error) => setScrapeKeywordState(error.message || "Could not load scrape keywords.")); }, []);

  const updateStage = (id, name) => setDraft((current) => current.map((stage) => stage.id === id ? { ...stage, name } : stage));
  const removeStage = (id) => setDraft((current) => current.filter((stage) => stage.id !== id));
  const workspaceTeams = teams.length ? teams : loadedTeams;
  const workspaceId = activeTeamId || loadedActiveTeamId;
  const activeTeam = workspaceTeams.find((team) => team.id === workspaceId);
  const canInvite = ["owner", "admin"].includes(activeTeam?.role);

  function reorderStages(sourceId, targetId) {
    setDraft((current) => {
      const sourceIndex = current.findIndex((stage) => stage.id === sourceId);
      const targetIndex = current.findIndex((stage) => stage.id === targetId);
      if (sourceIndex <= 0 || sourceIndex >= current.length - 1 || targetIndex <= 0 || targetIndex >= current.length - 1 || sourceIndex === targetIndex) return current;
      const next = [...current];
      const [stage] = next.splice(sourceIndex, 1);
      next.splice(targetIndex, 0, stage);
      return next;
    });
  }

  function updateClientStage(index, name) { setClientSettings((current) => ({ ...current, stages: current.stages.map((stage, stageIndex) => stageIndex === index ? name : stage) })); }
  function addClientStage() { setClientSettings((current) => ({ ...current, stages: [...current.stages, "New client stage"] })); }
  function removeClientStage(index) { setClientSettings((current) => ({ ...current, stages: current.stages.filter((_, stageIndex) => stageIndex !== index) })); }
  async function saveClientSettings() {
    setClientSettingsState("");
    try {
      const response = await fetch("/__directory-admin/client-settings", { method: "PUT", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ settings: clientSettings }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setClientSettings(body.settings);
      setSavedClientSettings(body.settings);
      setClientSettingsState("Client settings saved.");
    } catch (error) {
      setClientSettingsState(error.message || "Could not save Client settings.");
    }
  }
  function addScrapeKeyword() { const next = scrapeKeywordInput.trim(); if (next) setScrapeKeywords((current) => [...current, { keyword: next, description: "" }]); setScrapeKeywordInput(""); }
  async function saveScrapeKeywords() { setScrapeKeywordState(""); try { const response = await fetch("/__directory-admin/scrape-keywords", { method: "PUT", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ keywords: scrapeKeywords }) }); const body = await response.json(); if (!response.ok) throw new Error(body.error); setScrapeKeywords(body.keywords); setScrapeKeywordState("Keyword suggestions saved."); } catch (error) { setScrapeKeywordState(error.message || "Could not save scrape keywords."); } }

  async function addStage() {
    setStageState("");
    try {
      const response = await fetch("/__directory-admin/stages/ids", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ names: ["New stage"] }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setDraft((current) => [...current.slice(0, -1), body.stages[0], current[current.length - 1]]);
    } catch (error) {
      setStageState(error.message || "Could not create a stage ID.");
    }
  }

  async function saveStages() {
    setStageState("");
    setSavingStages(true);
    try {
      const savedStages = await onSaveStages(draft);
      if (Array.isArray(savedStages)) setDraft(savedStages);
      setStageState("Prospect stages saved successfully.");
    } catch (error) {
      setStageState(error.message || "Could not save prospect stages.");
    } finally {
      setSavingStages(false);
    }
  }

  async function switchWorkspace(teamId) {
    if (onSwitchTeam) return onSwitchTeam(teamId);
    const response = await fetch("/__directory-admin/teams/active", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ teamId }) });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error);
    setLoadedActiveTeamId(body.activeTeamId);
  }

  async function invite(event) {
    event.preventDefault();
    setInviteState("");
    try {
      if (onInvite) await onInvite({ email, role });
      else {
        const response = await fetch("/__directory-admin/teams/invitations", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ email, role }) });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
      }
      setEmail("");
      setInviteState("Invitation sent.");
    } catch (error) {
      setInviteState(error.message || "Could not send the invitation.");
    }
  }

  return <section className="workspace-panel settings-panel">
    <span className="crm-kicker">WORKSPACE SETTINGS</span>
    <h1>Settings</h1>
    <p>Personalise your profile image, prospect stages, and the defaults used to run Client operations.</p>
    <section className="settings-section">
      <h2>Profile image</h2>
      <div className="settings-avatar-row"><div className="settings-avatar">{avatar ? <img src={avatar} alt="Your profile"/> : "CP"}</div><div><p>Use a PNG, JPEG, or WebP image up to 2 MB.</p><SecondaryTextButton type="button" onClick={() => input.current?.click()}>Upload image</SecondaryTextButton><input ref={input} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => onUpload(event.target.files?.[0])}/></div></div>
    </section>
    <section className="settings-section">
      <h2>Scrape keyword suggestions</h2><p>Save approved search terms to select them on the Scrapes page. You can still type a one-off keyword manually.</p>
      <div id="scrape-keyword-suggestions" className={`scrape-keyword-settings${keywordSuggestionsExpanded ? " is-expanded" : " is-collapsed"}`}>{scrapeKeywords.map((item, index) => <div key={`${item.keyword}-${index}`}><label>Keyword or specialty<input value={item.keyword || item.specialty || ""} onChange={(event) => setScrapeKeywords((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, keyword: event.target.value } : entry))} placeholder="Keyword or specialty"/></label><label>Description (optional)<textarea rows="3" value={item.description || item.definition || ""} onChange={(event) => setScrapeKeywords((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, description: event.target.value } : entry))} placeholder="What this specialty or keyword means"/></label><SecondaryTextButton type="button" onClick={() => setScrapeKeywords((current) => current.filter((_, entryIndex) => entryIndex !== index))}>Remove</SecondaryTextButton></div>)}</div>
      {scrapeKeywords.length > 1 && <SecondaryTextButton type="button" className="scrape-keyword-toggle" aria-controls="scrape-keyword-suggestions" aria-expanded={keywordSuggestionsExpanded} onClick={() => setKeywordSuggestionsExpanded((expanded) => !expanded)}>{keywordSuggestionsExpanded ? "Show fewer suggestions" : `Show all ${scrapeKeywords.length} suggestions`}</SecondaryTextButton>}
      <div className="settings-actions"><input className="scrape-keyword-add-input" value={scrapeKeywordInput} onChange={(event) => setScrapeKeywordInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addScrapeKeyword(); } }} placeholder="Add approved keyword"/><SecondaryTextButton type="button" onClick={addScrapeKeyword}>Add keyword</SecondaryTextButton><PrimaryTextButton type="button" onClick={saveScrapeKeywords}>Save keywords</PrimaryTextButton></div>{scrapeKeywordState && <p className="settings-status" role="status">{scrapeKeywordState}</p>}
    </section>
    <section className="settings-section">
      <h2>Prospect stages</h2>
      <p>Drag a middle stage to set its order. The first To contact stage and final Client stage are protected. Changes are saved only when you select Save stages.</p>
      <div className="stage-settings-list">
        {draft.map((stage, index) => {
          const locked = index === 0 || index === draft.length - 1;
          return <div key={stage.id} className={`${dragOverId === stage.id ? "stage-drop-target" : ""}${draggingId === stage.id ? " stage-row-dragging" : ""}`} onDragOver={(event) => { if (!locked && draggingId && draggingId !== stage.id) event.preventDefault(); }} onDragEnter={() => { if (!locked && draggingId !== stage.id) setDragOverId(stage.id); }} onDragLeave={() => { if (dragOverId === stage.id) setDragOverId(""); }} onDrop={(event) => { event.preventDefault(); reorderStages(draggingId, stage.id); setDraggingId(""); setDragOverId(""); }}>
            <span className={`stage-drag-handle${locked ? " locked" : ""}`} draggable={!locked} role="img" aria-label={locked ? "Fixed stage" : `Drag ${stage.name} to reorder`} title={locked ? "Fixed stage" : "Drag to reorder"} onDragStart={(event) => { if (locked) return; event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", stage.id); setDraggingId(stage.id); }} onDragEnd={() => { setDraggingId(""); setDragOverId(""); }}>⠿</span>
            <input value={stage.name} readOnly={locked} onChange={(event) => updateStage(stage.id, event.target.value)} aria-label="Stage name" aria-readonly={locked}/>
            <div className="stage-settings-actions">{locked ? <SecondaryTextButton type="button" disabled>Protected</SecondaryTextButton> : <SecondaryTextButton type="button" onClick={() => removeStage(stage.id)}>Remove</SecondaryTextButton>}</div>
          </div>;
        })}
      </div>
      <div className="settings-actions"><SecondaryTextButton type="button" onClick={addStage} disabled={savingStages}>Add stage</SecondaryTextButton><PrimaryTextButton type="button" onClick={saveStages} disabled={savingStages}>{savingStages ? "Saving…" : "Save stages"}</PrimaryTextButton></div>
      {stageState && <p className="settings-status" role="status">{stageState}</p>}
    </section>
    <section className="settings-section">
      <h2>Client operations</h2>
      <p>Set the stages used for clients, default payment terms, and the starting copy for new invoices.</p>
      <div className="client-stage-list">{clientSettings.stages.map((stage, index) => <div key={`${index}-${stage}`}><input value={stage} onChange={(event) => updateClientStage(index, event.target.value)} aria-label={`Client stage ${index + 1}`}/><SecondaryTextButton type="button" disabled={clientSettings.stages.length === 1} onClick={() => removeClientStage(index)}>Remove</SecondaryTextButton></div>)}</div>
      <div className="settings-actions"><SecondaryTextButton type="button" onClick={addClientStage}>Add client stage</SecondaryTextButton></div>
      <div className="client-settings-grid"><label>Default currency<select value={clientSettings.currency} onChange={(event) => setClientSettings((current) => ({ ...current, currency: event.target.value }))}><option value="MAD">MAD — Moroccan dirham</option><option value="EUR">EUR — Euro</option><option value="USD">USD — US dollar</option></select></label><label>Payment terms (days)<input type="number" min="0" max="365" value={clientSettings.paymentTermsDays} onChange={(event) => setClientSettings((current) => ({ ...current, paymentTermsDays: Number(event.target.value) }))}/></label></div>
      <div className="invoice-template-settings"><h3>Invoice template defaults</h3><label>Invoice prefix<input value={clientSettings.invoiceTemplate.prefix} onChange={(event) => setClientSettings((current) => ({ ...current, invoiceTemplate: { ...current.invoiceTemplate, prefix: event.target.value } }))} placeholder="INV"/></label><label>Payment note<textarea rows="2" value={clientSettings.invoiceTemplate.dueNote} onChange={(event) => setClientSettings((current) => ({ ...current, invoiceTemplate: { ...current.invoiceTemplate, dueNote: event.target.value } }))}/></label><label>Footer<textarea rows="2" value={clientSettings.invoiceTemplate.footer} onChange={(event) => setClientSettings((current) => ({ ...current, invoiceTemplate: { ...current.invoiceTemplate, footer: event.target.value } }))}/></label></div>
      <div className="settings-actions"><PrimaryTextButton type="button" onClick={saveClientSettings}>Save Client settings</PrimaryTextButton></div>
      {clientSettingsState && <p className="settings-status" role="status">{clientSettingsState}</p>}
    </section>
    <section className="settings-section">
      <h2>Workspace team</h2>
      <p>Choose the workspace you are working in. Invitations give new teammates access after they complete the email invite.</p>
      <label className="team-select">Active workspace<select value={workspaceId} onChange={(event) => switchWorkspace(event.target.value)}>{workspaceTeams.map((team) => <option value={team.id} key={team.id}>{team.name} ({team.role})</option>)}</select></label>
      {canInvite && <form className="team-invite-form" onSubmit={invite}><label>Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="teammate@example.com"/></label><label>Role<select value={role} onChange={(event) => setRole(event.target.value)}><option value="member">Member</option><option value="admin">Admin</option></select></label><PrimaryTextButton type="submit">Invite teammate</PrimaryTextButton></form>}
      {inviteState && <p className="settings-status" role="status">{inviteState}</p>}
    </section>
  </section>;
}
