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
    const [stageState, setStageState] = useState("");
    useEffect(() => setDraft(stages), [stages]);
    useEffect(() => { if (teams.length)
        return; fetch("/__directory-admin/teams", { headers: { Accept: "application/json" }, cache: "no-store" }).then(async (response) => { const body = await response.json(); if (!response.ok)
        throw new Error(body.error); return body; }).then((body) => { setLoadedTeams(body.teams || []); setLoadedActiveTeamId(body.activeTeamId || ""); }).catch((error) => setInviteState(error.message || "Could not load workspaces.")); }, [teams.length]);
    const updateStage = (id, name) => setDraft((current) => current.map((stage) => stage.id === id ? { ...stage, name } : stage));
    const removeStage = (id) => setDraft((current) => current.filter((stage) => stage.id !== id));
    const workspaceTeams = teams.length ? teams : loadedTeams;
    const workspaceId = activeTeamId || loadedActiveTeamId;
    const activeTeam = workspaceTeams.find((team) => team.id === workspaceId);
    const canInvite = ["owner", "admin"].includes(activeTeam?.role);
    async function addStage() { setStageState(""); try {
        const response = await fetch("/__directory-admin/stages/ids", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ names: ["New stage"] }) });
        const body = await response.json();
        if (!response.ok)
            throw new Error(body.error);
        setDraft((current) => [...current.slice(0, -1), body.stages[0], current[current.length - 1]]);
    }
    catch (error) {
        setStageState(error.message || "Could not create a stage ID.");
    } }
    async function switchWorkspace(teamId) { if (onSwitchTeam)
        return onSwitchTeam(teamId); const response = await fetch("/__directory-admin/teams/active", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ teamId }) }); const body = await response.json(); if (!response.ok)
        throw new Error(body.error); setLoadedActiveTeamId(body.activeTeamId); }
    async function invite(event) { event.preventDefault(); setInviteState(""); try {
        if (onInvite)
            await onInvite({ email, role });
        else {
            const response = await fetch("/__directory-admin/teams/invitations", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ email, role }) });
            const body = await response.json();
            if (!response.ok)
                throw new Error(body.error);
        }
        setEmail("");
        setInviteState("Invitation sent.");
    }
    catch (error) {
        setInviteState(error.message || "Could not send the invitation.");
    } }
    return <section className="workspace-panel settings-panel"><span className="crm-kicker">WORKSPACE SETTINGS</span><h1>Settings</h1><p>Personalise your profile image and the stages used to manage prospects.</p><section className="settings-section"><h2>Profile image</h2><div className="settings-avatar-row"><div className="settings-avatar">{avatar ? <img src={avatar} alt="Your profile"/> : "CP"}</div><div><p>Use a PNG, JPEG, or WebP image up to 2 MB.</p><SecondaryTextButton type="button" onClick={() => input.current?.click()}>Upload image</SecondaryTextButton><input ref={input} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => onUpload(event.target.files?.[0])}/></div></div></section><section className="settings-section"><h2>Prospect stages</h2><p>The first To contact stage and final Client stage are protected. All other stages keep their stable hidden IDs when renamed.</p><div className="stage-settings-list">{draft.map((stage, index) => { const locked = index === 0 || index === draft.length - 1; return <div key={stage.id}><input value={stage.name} readOnly={locked} onChange={(event) => updateStage(stage.id, event.target.value)} aria-label="Stage name" aria-readonly={locked}/><SecondaryTextButton type="button" disabled={locked || draft.length === 1} onClick={() => removeStage(stage.id)}>{locked ? "Protected" : "Remove"}</SecondaryTextButton></div>; })}</div><div className="settings-actions"><SecondaryTextButton type="button" onClick={addStage}>Add stage</SecondaryTextButton><PrimaryTextButton type="button" onClick={() => onSaveStages(draft)}>Save stages</PrimaryTextButton></div>{stageState && <p className="settings-status" role="status">{stageState}</p>}</section><section className="settings-section"><h2>Workspace team</h2><p>Choose the workspace you are working in. Invitations give new teammates access after they complete the email invite.</p><label className="team-select">Active workspace<select value={workspaceId} onChange={(event) => switchWorkspace(event.target.value)}>{workspaceTeams.map((team) => <option value={team.id} key={team.id}>{team.name} ({team.role})</option>)}</select></label>{canInvite && <form className="team-invite-form" onSubmit={invite}><label>Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="teammate@example.com"/></label><label>Role<select value={role} onChange={(event) => setRole(event.target.value)}><option value="member">Member</option><option value="admin">Admin</option></select></label><PrimaryTextButton type="submit">Invite teammate</PrimaryTextButton></form>}{inviteState && <p className="settings-status" role="status">{inviteState}</p>}</section></section>;
}
