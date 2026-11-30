import { useEffect, useRef, useState } from "react";
import { PrimaryTextButton, SecondaryTextButton } from "./Buttons";

export default function SettingsPanel({ avatar, onUpload, stages, onSaveStages, teams = [], activeTeamId, onSwitchTeam, onInvite }) {
  const input = useRef(null);
  const [draft, setDraft] = useState(stages);
  const [loadedTeams, setLoadedTeams] = useState([]);
  const [loadedActiveTeamId, setLoadedActiveTeamId] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const [inviteState, setInviteState] = useState("");
  useEffect(() => setDraft(stages), [stages]);
  useEffect(() => { if (teams.length) return; fetch("/__directory-admin/teams", { headers: { Accept: "application/json" }, cache: "no-store" }).then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error); return body; }).then((body) => { setLoadedTeams(body.teams || []); setLoadedActiveTeamId(body.activeTeamId || ""); }).catch((error) => setInviteState(error.message || "Could not load workspaces.")); }, [teams.length]);
  const updateStage = (index, value) => setDraft((current) => current.map((stage, stageIndex) => stageIndex === index ? value : stage));
  const removeStage = (index) => setDraft((current) => current.filter((_, stageIndex) => stageIndex !== index));
  const workspaceTeams = teams.length ? teams : loadedTeams;
  const workspaceId = activeTeamId || loadedActiveTeamId;
  const activeTeam = workspaceTeams.find((team) => team.id === workspaceId);
  const canInvite = ["owner", "admin"].includes(activeTeam?.role);
  async function switchWorkspace(teamId) { if (onSwitchTeam) return onSwitchTeam(teamId); const response = await fetch("/__directory-admin/teams/active", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ teamId }) }); const body = await response.json(); if (!response.ok) throw new Error(body.error); setLoadedActiveTeamId(body.activeTeamId); }
  async function invite(event) { event.preventDefault(); setInviteState(""); try { if (onInvite) await onInvite({ email, role }); else { const response = await fetch("/__directory-admin/teams/invitations", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ email, role }) }); const body = await response.json(); if (!response.ok) throw new Error(body.error); } setEmail(""); setInviteState("Invitation sent."); } catch (error) { setInviteState(error.message || "Could not send the invitation."); } }

  return <section className="workspace-panel settings-panel">
    <span className="crm-kicker">WORKSPACE SETTINGS</span>
    <h1>Settings</h1>
    <p>Personalise your profile image and the stages used to manage prospects.</p>
    <section className="settings-section">
      <h2>Profile image</h2>
      <div className="settings-avatar-row"><div className="settings-avatar">{avatar ? <img src={avatar} alt="Your profile" /> : "CP"}</div><div><p>Use a PNG, JPEG, or WebP image up to 2 MB.</p><SecondaryTextButton type="button" onClick={() => input.current?.click()}>Upload image</SecondaryTextButton><input ref={input} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => onUpload(event.target.files?.[0])} /></div></div>
    </section>
    <section className="settings-section">
      <h2>Prospect stages</h2>
      <p>Edit, remove, or add stages. Existing prospects retain the matching stage by its current position.</p>
      <div className="stage-settings-list">{draft.map((stage, index) => <div key={`${index}-${stage}`}><input value={stage} onChange={(event) => updateStage(index, event.target.value)} aria-label={`Stage ${index + 1}`} /><SecondaryTextButton type="button" disabled={draft.length === 1} onClick={() => removeStage(index)}>Remove</SecondaryTextButton></div>)}</div>
      <div className="settings-actions"><SecondaryTextButton type="button" onClick={() => setDraft((current) => [...current, "New stage"])}>Add stage</SecondaryTextButton><PrimaryTextButton type="button" onClick={() => onSaveStages(draft)}>Save stages</PrimaryTextButton></div>
    </section>
    <section className="settings-section">
      <h2>Workspace team</h2>
      <p>Choose the workspace you are working in. Invitations give new teammates access after they complete the email invite.</p>
      <label className="team-select">Active workspace<select value={workspaceId} onChange={(event) => switchWorkspace(event.target.value)}>{workspaceTeams.map((team) => <option value={team.id} key={team.id}>{team.name} ({team.role})</option>)}</select></label>
      {canInvite && <form className="team-invite-form" onSubmit={invite}><label>Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="teammate@example.com" /></label><label>Role<select value={role} onChange={(event) => setRole(event.target.value)}><option value="member">Member</option><option value="admin">Admin</option></select></label><PrimaryTextButton type="submit">Invite teammate</PrimaryTextButton></form>}
      {inviteState && <p className="settings-status" role="status">{inviteState}</p>}
    </section>
  </section>;
}
