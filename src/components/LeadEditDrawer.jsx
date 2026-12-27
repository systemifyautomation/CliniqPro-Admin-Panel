import { useState } from "react";
import { PrimaryTextButton, SecondaryTextButton } from "./Buttons";

const fields = [
  ["name", "Name"], ["phone_number", "Phone"], ["email", "Email"],
  ["specialty", "Specialty"], ["practice_status", "Practice status"],
  ["form_label", "Form label"], ["form_url", "Form URL"], ["platform", "Platform"],
];

export default function LeadEditDrawer({ lead, onClose, onSave, saving, status }) {
  const [initial] = useState(() => ({ ...Object.fromEntries(fields.map(([key]) => [key, lead[key] ?? ""])), other_fields: JSON.stringify(lead.other_fields ?? {}, null, 2) }));
  const [values, setValues] = useState(initial);
  const [error, setError] = useState("");
  function submit(event) {
    event.preventDefault();
    const changes = Object.fromEntries(fields.filter(([key]) => values[key] !== initial[key]).map(([key]) => [key, values[key]]));
    if (values.other_fields !== initial.other_fields) {
      try {
        const parsed = JSON.parse(values.other_fields);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
        changes.other_fields = parsed;
      } catch {
        setError("Other fields must be a valid JSON object.");
        return;
      }
    }
    setError("");
    if (!Object.keys(changes).length) { onClose(); return; }
    onSave(changes);
  }
  return <>
    <button type="button" className="prospect-notes-backdrop is-open" aria-label="Close lead editor" onClick={onClose} disabled={saving} />
    <aside className="prospect-edit-drawer is-open" aria-label="Edit lead">
      <header><div><span className="crm-kicker">EDIT LEAD</span><h2>{lead.name || "Untitled lead"}</h2></div><SecondaryTextButton type="button" onClick={onClose} disabled={saving}>Close</SecondaryTextButton></header>
      <form onSubmit={submit}>
        <div className="prospect-edit-fields">
          {fields.map(([key, label]) => <label key={key}>{label}<input value={values[key]} required={key === "form_url" || key === "platform"} maxLength={key === "form_url" ? 2048 : key === "platform" ? 100 : 10000} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} /></label>)}
          <label className="prospect-edit-full-width">Other fields (JSON object)<textarea rows="8" value={values.other_fields} onChange={(event) => setValues((current) => ({ ...current, other_fields: event.target.value }))} /></label>
        </div>
        <footer><PrimaryTextButton type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</PrimaryTextButton>{(error || status) && <p role="status">{error || status}</p>}</footer>
      </form>
    </aside>
  </>;
}
