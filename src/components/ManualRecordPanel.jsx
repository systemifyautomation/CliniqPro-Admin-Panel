import { useEffect, useRef, useState } from "react";
import { PrimaryButton, SecondaryTextButton } from "./Buttons";

export default function ManualRecordPanel({ kind, fields, onSave }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const firstInput = useRef(null);
  const trigger = useRef(null);
  useEffect(() => { if (open) firstInput.current?.focus(); }, [open]);
  function close() {
    if (saving) return;
    setOpen(false);
    setValues({});
    setMessage("");
    trigger.current?.querySelector("button")?.focus();
  }
  async function submit(event) {
    event.preventDefault();
    const nameKey = fields[0].key;
    if (!values[nameKey]?.trim()) { setMessage("Please enter a name."); return; }
    setSaving(true);
    setMessage("");
    try {
      const record = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()]));
      if (kind === "lead" && !record.platform) record.platform = "manual entry";
      await onSave([record]);
      setOpen(false);
      setValues({});
      trigger.current?.querySelector("button")?.focus();
    } catch (error) {
      setMessage(error.message || `Could not add the ${kind}.`);
    } finally { setSaving(false); }
  }
  const visibleFields = fields.filter((field) => field.key !== "received_at");
  return <>
    <span ref={trigger}><PrimaryButton type="button" onClick={() => setOpen(true)}>Add {kind}</PrimaryButton></span>
    {open && <div className="import-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }} onKeyDown={(event) => { if (event.key === "Escape") close(); }}>
      <section className="import-dialog" role="dialog" aria-modal="true" aria-labelledby={`manual-${kind}-title`}>
        <header><div><span className="crm-kicker">MANUAL ENTRY</span><h2 id={`manual-${kind}-title`}>Add {kind}</h2><p>Enter the details you have. Only the name is required.</p></div><SecondaryTextButton type="button" disabled={saving} onClick={close}>Close</SecondaryTextButton></header>
        <form onSubmit={submit}>
          <div className="manual-record-fields">{visibleFields.map((field, index) => <label key={field.key}>{field.label}{index === 0 && " *"}<input ref={index === 0 ? firstInput : undefined} required={index === 0} type={field.key === "email" ? "email" : "text"} value={values[field.key] || ""} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} /></label>)}</div>
          {message && <p className="import-message" role="alert">{message}</p>}
          <div className="import-dialog-actions"><SecondaryTextButton type="button" disabled={saving} onClick={close}>Cancel</SecondaryTextButton><PrimaryButton type="submit" disabled={saving}>{saving ? "Saving…" : `Save ${kind}`}</PrimaryButton></div>
        </form>
      </section>
    </div>}
  </>;
}
