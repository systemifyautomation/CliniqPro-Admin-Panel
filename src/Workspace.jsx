import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { PrimaryTextButton, SecondaryTextButton } from "./components/Buttons";
import LoadingIndicator from "./components/LoadingIndicator";
import NavigationIcon from "./components/NavigationIcon";
import SettingsPanel from "./components/SettingsPanel";
import TemplatePanel from "./components/TemplatePanel";
import ImportRecordsPanel from "./components/ImportRecordsPanel";
import ManualRecordPanel from "./components/ManualRecordPanel";
import RoutePlannerPanel from "./components/RoutePlannerPanel";
import CopywritingPanel from "./components/CopywritingPanel";
import FilterPanel from "./components/FilterPanel";
import SortingPanel from "./components/SortingPanel";
import AppointmentRequestsPanel from "./components/AppointmentRequestsPanel";
import LeadEditDrawer from "./components/LeadEditDrawer";
import ProfileAnalyticsPanel from "./components/ProfileAnalyticsPanel";
import { scrapeCountries, scrapeLocations } from "./data/scrapeLocations";
const defaultStageNames = [
  "To contact",
  "Follow-up",
  "Replied",
  "Demo",
  "Client",
];
const prospectSortOptions = [
  { value: "name_asc", label: "Name: A to Z", summary: "Name A–Z" },
  { value: "name_desc", label: "Name: Z to A", summary: "Name Z–A" },
  { value: "newest", label: "Created: newest first", summary: "Newest first" },
  { value: "oldest", label: "Created: oldest first", summary: "Oldest first" },
  { value: "city_asc", label: "City: A to Z", summary: "City A–Z" },
  { value: "city_desc", label: "City: Z to A", summary: "City Z–A" },
];
const leadSortOptions = [
  { value: "newest", label: "Received: newest first", summary: "Newest first" },
  { value: "oldest", label: "Received: oldest first", summary: "Oldest first" },
  { value: "name_asc", label: "Name: A to Z", summary: "Name A–Z" },
  { value: "name_desc", label: "Name: Z to A", summary: "Name Z–A" },
];
const prospectImportFields = [
  [
    "title",
    "Business name",
    ["businessname", "name", "title", "company", "companyname"],
  ],
  ["city", "City", ["city", "town"]],
  [
    "categoryName",
    "Specialty",
    ["specialty", "category", "categoryname", "industry"],
  ],
  ["address", "Address", ["address", "fulladdress"]],
  ["phone", "Phone", ["phone", "telephone", "phonenumber", "mobile"]],
  ["email", "Email", ["email", "emailaddress"]],
  ["website", "Website", ["website", "url", "site", "web"]],
  [
    "cliniqpro_url",
    "CliniqPro intake form",
    ["cliniqprourl", "cliniqproformurl", "intakeformurl", "intakeurl"],
  ],
  ["description", "Description", ["description", "about", "notes"]],
].map(([key, label, aliases]) => ({ key, label, aliases }));
const leadImportFields = [
  ["name", "Name", ["name", "fullname", "firstname", "contactname"]],
  ["email", "Email", ["email", "emailaddress"]],
  ["phone_number", "Phone", ["phone", "telephone", "phonenumber", "mobile", "whatsapp", "whatsappnumber"]],
  ["specialty", "Specialty", ["specialty", "speciality"]],
  ["practice_status", "Practice status", ["practicestatus"]],
  ["message", "Message", ["message", "enquiry", "inquiry", "notes"]],
  ["form_url", "Form URL", ["formurl", "sourceurl", "url"]],
  ["form_label", "Form label", ["formlabel", "formname"]],
  ["platform", "Platform", ["platform", "source"]],
  [
    "received_at",
    "Received at",
    ["receivedat", "date", "createdat", "submittedat"],
  ],
].map(([key, label, aliases]) => ({ key, label, aliases }));
const navigation = [
  {
    id: "prospects",
    label: "Prospects",
    path: "/prospects",
    icon: "prospects",
  },
  { id: "leads", label: "Leads", path: "/leads", icon: "leads" },
  { id: "rdv", label: "RDV", path: "/rdv", icon: "rdv" },
  { id: "clients", label: "Clients", path: "/clients", icon: "clients" },
  { id: "scrapes", label: "Scrapes", path: "/scrapes", icon: "scrapes" },
  { id: "copywriting", label: "Copywriting", path: "/copywriting", icon: "copywriting" },
  { id: "routes", label: "Route planner", path: "/routes", icon: "routes" },
  {
    id: "email",
    label: "Email templates",
    path: "/email-templates",
    icon: "email",
  },
  {
    id: "whatsapp",
    label: "WhatsApp templates",
    path: "/whatsapp-templates",
    icon: "whatsapp",
  },
  { id: "settings", label: "Settings", path: "/settings", icon: "settings" },
];
const value = (item, keys, fallback = "") =>
  keys
    .map((key) => item[key])
    .find(
      (entry) =>
        entry !== undefined && entry !== null && String(entry).trim() !== "",
    ) || fallback;
const webUrl = (item) =>
  item && /^https?:\/\//i.test(item) ? item : item ? `https://${item}` : "";
function ProspectActionIcon({ name }) {
  if (name === "whatsapp")
    return <svg viewBox="0 0 448 512" aria-hidden="true" focusable="false" className="prospect-action-whatsapp"><path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.2 29.6 110.8L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-24.2-115-67.1-156.9Zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.7 184.6-186.6 184.6Zm101.5-138c-5.5-2.8-32.8-16.2-37.9-18.1-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.5-14.4 18.1-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.2 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.5-19.4 19-19.4 46.3s19.9 53.7 22.6 57.4c2.8 3.7 39.1 59.7 94.8 83.7 13.2 5.7 23.5 9.1 31.5 11.7 13.2 4.2 25.2 3.6 34.7 2.2 10.6-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.6-5-4.2-10.5-6.9Z" /></svg>;
  const paths = {
    maps: <><path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z" /><circle cx="12" cy="9" r="2.25" /></>,
    external: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" /></>,
    notes: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></>,
    edit: <><path d="m4 20 4.2-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" /><path d="m13.8 7.2 3 3" /></>,
    pause: <><path d="M8 5v14M16 5v14" /></>,
    resume: <path d="m9 6 8 6-8 6Z" />,
    delete: <><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" /></>,
  };
  return <svg className={`prospect-action-${name}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}
function ProspectIconAction({ name, label, href, onClick, className = "", ...actionProps }) {
  const props = { className: `prospect-icon-action ${className}`, "aria-label": label, title: label, ...actionProps };
  const icon = name === "refresh"
    ? <RefreshCw aria-hidden="true" focusable="false" />
    : <ProspectActionIcon name={name} />;
  return href ? <a {...props} href={href} target="_blank" rel="noreferrer">{icon}</a> : <button {...props} type="button" onClick={onClick}>{icon}</button>;
}
const readStages = (key) => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(saved) &&
      saved.length &&
      saved.every(
        (stage) =>
          stage &&
          typeof stage.id === "string" &&
          typeof stage.name === "string" &&
          stage.name.trim(),
      )
      ? saved
      : [];
  } catch {
    return [];
  }
};
function sectionForPath(pathname) {
  if (pathname === "/scripts") return "scrapes";
  if (/^\/prospects\/[^/]+\/?$/.test(pathname)) return "prospects";
  if (/^\/leads\/[^/]+\/?$/.test(pathname)) return "leads";
  return navigation.find((item) => item.path === pathname)?.id || "prospects";
}
function leadIdForPath(pathname) {
  const match = /^\/leads\/([^/]+)\/?$/.exec(pathname);
  if (!match) return "";
  try { return decodeURIComponent(match[1]); } catch { return ""; }
}
function prospectIdForPath(pathname) {
  const match = /^\/prospects\/([^/]+)\/?$/.exec(pathname);
  if (!match) return "";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return "";
  }
}
function normalize(place, index, stages) {
  const workflow = Array.isArray(place.prospect_workflows)
    ? place.prospect_workflows[0]
    : place.prospect_workflows;
  const savedStageStates = workflow?.stage_states;
  const stageStates =
    savedStageStates && Object.keys(savedStageStates).length
      ? savedStageStates
      : stages[0]?.id
        ? { [stages[0].id]: true }
        : {};
  const savedNotes = Array.isArray(workflow?.notes)
    ? workflow.notes
    : typeof workflow?.notes === "string" && workflow.notes.trim()
      ? [{ id: "legacy-note", text: workflow.notes.trim() }]
      : [];
  const isPaused = workflow?.is_paused === true;
  const profileDeletionRequest = Array.isArray(place.cliniqpro_profile_deletion_requests)
    ? place.cliniqpro_profile_deletion_requests[0]
    : place.cliniqpro_profile_deletion_requests;
  const activeStage = [...stages]
    .reverse()
    .find((stage) => stageStates[stage.id] === true);
  return {
    raw: place,
    id: value(place, ["id", "placeId", "place_id", "cid"], `place-${index}`),
    name: value(place, ["title", "business_name", "name"], "Unnamed prospect"),
    city: value(place, ["city", "city_name", "city_slug"], "Unknown city"),
    specialty: value(
      place,
      ["categoryName", "specialty", "specialty_slug", "category"],
      "Unspecified",
    ),
    stageStates,
    notes: savedNotes,
    cliniqproProfileDeletionStatus: profileDeletionRequest?.status || "",
    isPaused,
    status: isPaused ? "Paused" : activeStage?.name || stages[0]?.name || "To contact",
  };
}
function formatPhone(phone) {
  const raw = String(phone || "").trim();
  const digits = raw.replace(/\D/g, "");
  if (/^212\d{9}$/.test(digits))
    return `+212 ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`;
  if (/^0\d{9}$/.test(digits))
    return `${digits.slice(0, 2)} ${digits.slice(2, 4)} ${digits.slice(4, 6)} ${digits.slice(6, 8)} ${digits.slice(8)}`;
  return raw;
}
function phoneHref(phone) {
  const raw = String(phone || "").trim();
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (raw.startsWith("+")) return `tel:+${digits}`;
  if (raw.startsWith("00")) return `tel:+${digits.slice(2)}`;
  if (/^212\d{9}$/.test(digits)) return `tel:+${digits}`;
  return `tel:${digits}`;
}
function whatsappNumber(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (/^00\d+$/.test(digits)) return digits.slice(2);
  if (/^0\d{9}$/.test(digits)) return `212${digits.slice(1)}`;
  return /^\d{7,15}$/.test(digits) ? digits : "";
}
function whatsappHref(phone, message) {
  const number = whatsappNumber(phone);
  return number
    ? `https://wa.me/${number}?text=${encodeURIComponent(message)}`
    : "";
}
function applyWhatsappTemplate(template, name) {
  return (template || "Hello {{name}},").replace(
    /{{\s*(name|nom|first_name)\s*}}/gi,
    name || "there",
  );
}
function leadLabel(lead) {
  return value(
    lead || {},
    ["name"],
    "Untitled lead",
  );
}
function leadValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}
function labelForKey(key) {
  return String(key)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function StageProgress({ stages, stageStates }) {
  if (!stages.length) return null;
  const currentStageIndex = stages.reduce(
    (currentIndex, stage, index) =>
      stageStates[stage.id] === true ? index : currentIndex,
    -1,
  );
  const completed = currentStageIndex + 1;
  return (
    <div
      className="prospect-stage-progress"
      aria-label={`${completed} of ${stages.length} stages completed`}
      title={stages
        .map((stage, index) => `${stage.name}: ${index <= currentStageIndex ? "complete" : "not complete"}`)
        .join(" · ")}
    >
      {stages.map((stage, index) => (
        <span
          className={index <= currentStageIndex ? "is-complete" : ""}
          key={stage.id}
          aria-hidden="true"
        >
          <i />
          {index < stages.length - 1 && <b />}
        </span>
      ))}
    </div>
  );
}
function StagePicker({ stages, stageStates, onChange, disabled = false }) {
  if (!stages.length) return null;
  const currentStageIndex = stages.reduce(
    (currentIndex, stage, index) =>
      stageStates[stage.id] === true ? index : currentIndex,
    -1,
  );
  return (
    <fieldset className="crm-stage-picker" disabled={disabled}>
      <legend>Pipeline stage</legend>
      <div>
        {stages.map((stage, index) => {
          const selected = index === currentStageIndex;
          return (
            <button
              type="button"
              className={selected ? "selected" : ""}
              aria-pressed={selected}
              key={stage.id}
              onClick={() => onChange(stage.id)}
            >
              {stage.name}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
function ProspectNotesDrawer({
  open,
  prospect,
  draft,
  onDraftChange,
  onAdd,
  onEdit,
  onDelete,
  onClose,
  saving,
  status,
  subject = "prospect",
}) {
  const notes = Array.isArray(prospect?.notes) ? prospect.notes : [];
  const [editingNoteId, setEditingNoteId] = useState("");
  const [editingText, setEditingText] = useState("");
  const noteIdFor = (note, index) => note?.id || `note-${index}`;
  const startEditing = (note, index) => {
    setEditingNoteId(noteIdFor(note, index));
    setEditingText(typeof note === "string" ? note : note?.text || "");
  };
  const cancelEditing = () => {
    setEditingNoteId("");
    setEditingText("");
  };
  return (
    <>
      <button
        type="button"
        className={`prospect-notes-backdrop${open ? " is-open" : ""}`}
        aria-label="Close notes"
        tabIndex={open ? 0 : -1}
        onClick={onClose}
      />
      <aside
        className={`prospect-notes-drawer${open ? " is-open" : ""}`}
        aria-hidden={!open}
        aria-label={`${subject} notes`}
      >
        <header>
          <div>
            <span className="crm-kicker">{subject.toUpperCase()} NOTES</span>
            <h2>{prospect?.name || "Notes"}</h2>
          </div>
          <SecondaryTextButton type="button" onClick={onClose}>
            Close
          </SecondaryTextButton>
        </header>
        <div className="prospect-notes-list">
          {notes.length ? (
            notes.map((note, index) => (
              <article
                key={note?.id || `${note?.created_at || "note"}-${index}`}
              >
                {editingNoteId === noteIdFor(note, index) ? (
                  <form className="prospect-note-edit-form" onSubmit={(event) => {
                    event.preventDefault();
                    onEdit(noteIdFor(note, index), editingText, cancelEditing);
                  }}>
                    <textarea value={editingText} onChange={(event) => setEditingText(event.target.value)} maxLength="5000" rows="4" autoFocus />
                    <div><SecondaryTextButton type="button" onClick={cancelEditing}>Cancel</SecondaryTextButton><PrimaryTextButton type="submit" disabled={saving || !editingText.trim()}>Save</PrimaryTextButton></div>
                  </form>
                ) : <p>{typeof note === "string" ? note : note?.text}</p>}
                {note?.created_at && (
                  <time dateTime={note.created_at}>
                    {new Date(note.created_at).toLocaleString()}
                  </time>
                )}
                {editingNoteId !== noteIdFor(note, index) && (
                  <div className="prospect-note-actions">
                    <SecondaryTextButton
                      type="button"
                      className="prospect-note-action"
                      onClick={() => startEditing(note, index)}
                    >
                      Edit
                    </SecondaryTextButton>
                    <SecondaryTextButton
                      type="button"
                      className="prospect-note-action prospect-note-delete"
                      onClick={() => onDelete(noteIdFor(note, index))}
                    >
                      Delete
                    </SecondaryTextButton>
                  </div>
                )}
              </article>
            ))
          ) : (
            <p className="prospect-notes-empty">
              No notes yet. Add the first note below.
            </p>
          )}
        </div>
        <form className="prospect-note-form" onSubmit={onAdd}>
          <label>
            Add a note
            <textarea
              value={draft}
              onChange={(event) => onDraftChange(event.target.value)}
              maxLength="5000"
              rows="5"
              placeholder={`Write a note about this ${subject}…`}
            />
          </label>
          <PrimaryTextButton type="submit" disabled={saving || !draft.trim()}>
            {saving ? "Saving…" : "Add note"}
          </PrimaryTextButton>
          {status && <p role="status">{status}</p>}
        </form>
      </aside>
    </>
  );
}
const prospectSystemFields = new Set(["id", "team_id", "created_by", "updated_by", "created_at", "updated_at", "scrape_request_id", "prospect_workflows"]);
const prospectReadOnlyFields = new Set(["reviews", "images", "imageurls", "photos", "location", "profileid", "permanentlyclosed", "temporarilyclosed", "placeid"]);
const normalizedProspectField = (key) => String(key).replace(/[^a-z0-9]/gi, "").toLowerCase();
function prospectFieldLabel(key) {
  return key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function editableProspectFields(prospect) {
  return Object.entries(prospect?.raw || {}).filter(([key, fieldValue]) => !prospectSystemFields.has(key) && !prospectReadOnlyFields.has(normalizedProspectField(key)) && (fieldValue === null || ["string", "number", "boolean", "object"].includes(typeof fieldValue))).map(([key, fieldValue]) => {
    const isArray = Array.isArray(fieldValue);
    const arrayItemsAreJson = isArray && fieldValue.some((item) => item && typeof item === "object");
    return { key, label: prospectFieldLabel(key), isArray, arrayItemsAreJson, isJson: !isArray && fieldValue !== null && typeof fieldValue === "object", isLong: !isArray && /description|about|note|hours|services|languages/i.test(key), isNumber: typeof fieldValue === "number", value: isArray ? fieldValue.map((item) => item && typeof item === "object" ? JSON.stringify(item) : String(item ?? "")) : fieldValue !== null && typeof fieldValue === "object" ? JSON.stringify(fieldValue, null, 2) : String(fieldValue ?? "") };
  });
}
function ProspectEditDrawer({ open, prospect, onClose, onSave, saving, status }) {
  const [fields, setFields] = useState(() => editableProspectFields(prospect));
  const [changes, setChanges] = useState({});
  const [formError, setFormError] = useState("");
  useEffect(() => {
    if (open) {
      const nextFields = editableProspectFields(prospect);
      setFields(nextFields);
      setChanges(Object.fromEntries(nextFields.map((field) => [field.key, field.value])));
      setFormError("");
    }
  }, [open, prospect]);
  return <><button type="button" className={`prospect-notes-backdrop${open ? " is-open" : ""}`} aria-label="Close prospect editor" tabIndex={open ? 0 : -1} onClick={onClose} />
    <aside className={`prospect-edit-drawer${open ? " is-open" : ""}`} aria-hidden={!open} aria-label="Edit prospect">
      <header><div><span className="crm-kicker">EDIT PROSPECT</span><h2>{prospect?.name || "Prospect"}</h2></div><button className="prospect-edit-close" type="button" onClick={onClose} aria-label="Close prospect editor">×</button></header>
      <form onSubmit={(event) => { event.preventDefault(); try { const parsed = Object.fromEntries(fields.map((field) => [field.key, field.isArray ? (changes[field.key] || []).filter((item) => item.trim()).map((item) => field.arrayItemsAreJson ? JSON.parse(item) : item.trim()) : field.isJson ? JSON.parse(changes[field.key] || "null") : field.isNumber ? Number(changes[field.key]) : changes[field.key]])); setFormError(""); onSave(parsed); } catch { setFormError("JSON fields must contain valid JSON before saving."); } }}>
        <div className="prospect-edit-fields">{fields.map((field) => <label className={field.isLong || field.isJson || field.isArray ? "prospect-edit-full-width" : ""} key={field.key}>{field.label}{field.isArray ? <div className="prospect-array-inputs">{(changes[field.key] || []).map((item, index) => <div key={`${field.key}-${index}`}><input value={item} onChange={(event) => setChanges((current) => ({ ...current, [field.key]: current[field.key].map((entry, entryIndex) => entryIndex === index ? event.target.value : entry) }))} /><button type="button" onClick={() => setChanges((current) => ({ ...current, [field.key]: current[field.key].filter((_, entryIndex) => entryIndex !== index) }))} aria-label={`Remove ${field.label} item ${index + 1}`}>×</button></div>)}<button className="prospect-array-add" type="button" onClick={() => setChanges((current) => ({ ...current, [field.key]: [...(current[field.key] || []), ""] }))}>Add {field.label}</button></div> : field.isLong || field.isJson ? <textarea value={changes[field.key] ?? ""} onChange={(event) => setChanges((current) => ({ ...current, [field.key]: event.target.value }))} rows={field.isJson ? 7 : 4} /> : <input className={field.isNumber ? "prospect-edit-number" : ""} type={field.isNumber ? "number" : "text"} value={changes[field.key] ?? ""} onChange={(event) => setChanges((current) => ({ ...current, [field.key]: event.target.value }))} />}</label>)}</div>
        <footer><PrimaryTextButton type="submit" disabled={saving || !String(changes.title || "").trim()}>{saving ? "Saving…" : "Save changes"}</PrimaryTextButton>{(formError || status) && <p role="status">{formError || status}</p>}</footer>
      </form>
    </aside></>;
}
function IntakeLeadsPanel({ whatsappTemplate, stages }) {
  const [leads, setLeads] = useState([]);
  const [selectedId, setSelectedId] = useState(() => leadIdForPath(window.location.pathname));
  const routeLeadId = useRef(leadIdForPath(window.location.pathname));
  const filterVersion = useRef(0);
  const [linkedLead, setLinkedLead] = useState(null);
  const [linkedLeadState, setLinkedLeadState] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [receivedAfter, setReceivedAfter] = useState("");
  const [receivedBefore, setReceivedBefore] = useState("");
  const [sort, setSort] = useState("newest");
  const [message, setMessage] = useState("Loading intake leads…");
  const [notesOpen, setNotesOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionStatus, setActionStatus] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [editStatus, setEditStatus] = useState("");
  const [listVersion, setListVersion] = useState(0);
  const pageSize = 25;
  const selectLead = (id, replace = false) => {
    routeLeadId.current = id;
    setSelectedId(id);
    setNotesOpen(false);
    setEditOpen(false);
    setNoteDraft("");
    setActionStatus("");
    const path = id ? `/leads/${encodeURIComponent(id)}` : "/leads";
    if (window.location.pathname !== path) window.history[replace ? "replaceState" : "pushState"](null, "", path);
  };
  const resetLeadSelection = () => { routeLeadId.current = ""; filterVersion.current += 1; };
  useEffect(() => {
    const onPopState = () => {
      if (sectionForPath(window.location.pathname) !== "leads") return;
      const id = leadIdForPath(window.location.pathname);
      routeLeadId.current = id;
      setSelectedId(id);
      setNotesOpen(false);
      setEditOpen(false);
      setNoteDraft("");
      setActionStatus("");
      if (!id && leads.length) selectLead(leads[0].id, true);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [leads]);
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timeout);
  }, [query]);
  useEffect(() => {
    const controller = new AbortController();
    const requestVersion = filterVersion.current;
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      q: debouncedQuery,
      sort,
    });
    if (statusFilter) params.set("stageId", statusFilter);
    if (receivedAfter) params.set("receivedAfter", receivedAfter);
    if (receivedBefore) params.set("receivedBefore", receivedBefore);
    fetch(`/__directory-admin/intake-leads?${params}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error || "Could not load intake leads.");
        return body;
      })
      .then((body) => {
        if (requestVersion !== filterVersion.current) return;
        setLeads(body.leads);
        setTotal(body.total);
        setPage(body.page);
        if (!routeLeadId.current) selectLead(body.leads[0]?.id || "", true);
        setMessage(
          body.leads.length
            ? `${body.leads.length} lead(s) loaded.`
            : "No intake leads yet.",
        );
      })
      .catch((error) => {
        if (requestVersion === filterVersion.current && error.name !== "AbortError") setMessage(error.message || "Could not load intake leads.");
      });
    return () => controller.abort();
  }, [page, debouncedQuery, statusFilter, receivedAfter, receivedBefore, sort, listVersion]);
  useEffect(() => {
    setLinkedLead(null);
    setLinkedLeadState("");
    if (!selectedId || leads.some((lead) => lead.id === selectedId)) return;
    const controller = new AbortController();
    setLinkedLeadState("Loading selected lead…");
    const params = new URLSearchParams({ leadId: selectedId });
    fetch(`/__directory-admin/intake-leads?${params}`, { headers: { Accept: "application/json" }, cache: "no-store", signal: controller.signal })
      .then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error || "Could not load the selected lead."); return body; })
      .then((body) => { setLinkedLead(body.leads[0] || null); setLinkedLeadState(body.leads.length ? "" : "Lead not found in this workspace."); })
      .catch((error) => { if (error.name !== "AbortError") setLinkedLeadState(error.message || "Could not load the selected lead."); });
    return () => controller.abort();
  }, [selectedId, leads]);
  const selected = leads.find((lead) => lead.id === selectedId) || (linkedLead?.id === selectedId ? linkedLead : null);
  const extraFields =
    selected?.other_fields &&
    typeof selected.other_fields === "object" &&
    !Array.isArray(selected.other_fields)
      ? selected.other_fields
      : {};
  const leadWhatsappHref = whatsappHref(
    selected?.phone_number,
    applyWhatsappTemplate(whatsappTemplate, leadLabel(selected)),
  );
  async function updateLead(path, method, data) {
    if (!selected || saving) return false;
    const leadId = selected.id;
    setSaving(true);
    setActionStatus("");
    try {
      const response = await fetch(`/__directory-admin/intake-leads/${path}`, {
        method, headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ leadId, ...data }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not update the lead.");
      setLeads((current) => current.some((lead) => lead.id === leadId) ? current.map((lead) => lead.id === leadId ? { ...lead, ...body } : lead) : current);
      setLinkedLead((current) => current?.id === leadId ? { ...current, ...body } : current);
      return true;
    } catch (error) {
      setActionStatus(error.message || "Could not update the lead.");
      return false;
    } finally { setSaving(false); }
  }
  async function saveLead(changes) {
    if (!selected || saving) return;
    const leadId = selected.id;
    setSaving(true);
    setEditStatus("");
    try {
      const response = await fetch(`/__directory-admin/intake-leads/${encodeURIComponent(leadId)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ changes }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not update the lead.");
      setLeads((current) => current.some((lead) => lead.id === leadId) ? current.map((lead) => lead.id === leadId ? body.lead : lead) : current);
      setLinkedLead((current) => current?.id === leadId ? body.lead : current);
      setEditOpen(false);
      setActionStatus("Lead updated.");
      setListVersion((current) => current + 1);
    } catch (error) { setEditStatus(error.message || "Could not update the lead."); }
    finally { setSaving(false); }
  }
  async function deleteLead() {
    if (!selected || saving || !window.confirm(`Delete ${leadLabel(selected)} permanently, including its notes and stage history? This cannot be undone.`)) return;
    const leadId = selected.id;
    setSaving(true);
    setActionStatus("");
    try {
      const response = await fetch(`/__directory-admin/intake-leads/${encodeURIComponent(leadId)}`, { method: "DELETE", headers: { Accept: "application/json" } });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not delete the lead.");
      const remaining = leads.filter((lead) => lead.id !== leadId);
      setLeads(remaining);
      setLinkedLead((current) => current?.id === leadId ? null : current);
      if (routeLeadId.current === leadId) {
        if (!remaining.length && page > 1 && leads.some((lead) => lead.id === leadId)) {
          resetLeadSelection();
          setSelectedId("");
          setPage((current) => current - 1);
        } else selectLead(remaining[0]?.id || "", true);
      }
      setListVersion((current) => current + 1);
      setMessage("Lead deleted.");
    } catch (error) { setActionStatus(error.message || "Could not delete the lead."); }
    finally { setSaving(false); }
  }
  async function importLeads(records) {
    const response = await fetch("/__directory-admin/intake-leads/import", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ records }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Could not import leads.");
    setPage(1);
    setQuery("");
    setListVersion((current) => current + 1);
    setMessage(`${body.imported} lead(s) imported.`);
    return { ok: true, message: `${body.imported} lead(s) imported.` };
  }
  return (
    <>
      <header className="crm-header">
        <h1>Leads</h1>
        <ManualRecordPanel kind="lead" fields={leadImportFields} onSave={importLeads} />
        <ImportRecordsPanel
          kind="leads"
          fields={leadImportFields}
          onImport={importLeads}
        />
      </header>
      <p className="crm-load-state" role="status">
        {message}
      </p>
      <div className="prospect-controls">
        <FilterPanel entity="leads" activeCount={[query, statusFilter, receivedAfter, receivedBefore].filter(Boolean).length}>
          <label>Search<input value={query} onChange={(event) => { resetLeadSelection(); setQuery(event.target.value); setPage(1); }} placeholder="Name, contact, form, or platform" /></label>
          <label>Status<select value={statusFilter} onChange={(event) => { resetLeadSelection(); setStatusFilter(event.target.value); setPage(1); }}><option value="">All statuses</option>{stages.map((stage) => <option value={stage.id} key={stage.id}>{stage.name}</option>)}</select></label>
          <label>Received after<input type="date" value={receivedAfter} onChange={(event) => { resetLeadSelection(); setReceivedAfter(event.target.value); setPage(1); }} /></label>
          <label>Received before<input type="date" value={receivedBefore} onChange={(event) => { resetLeadSelection(); setReceivedBefore(event.target.value); setPage(1); }} /></label>
        </FilterPanel>
        <SortingPanel entity="leads" value={sort} options={leadSortOptions} onChange={(next) => { resetLeadSelection(); setSort(next); setPage(1); }} />
      </div>
      <section className="crm-workspace leads-workspace">
        <aside>
          <div className="crm-practice-list">
            {linkedLead && !leads.some((lead) => lead.id === linkedLead.id) && (
              <button type="button" className="active" onClick={() => selectLead(linkedLead.id)}>
                <strong>{leadLabel(linkedLead)}</strong>
                <span>Selected lead · {new Date(linkedLead.received_at).toLocaleDateString()}</span>
                <em>{linkedLead.form_label || linkedLead.form_url}</em>
                <StageProgress stages={stages} stageStates={linkedLead.stage_states || {}} />
              </button>
            )}
            {leads.map((lead) => (
              <button
                type="button"
                key={lead.id}
                className={lead.id === selected?.id ? "active" : ""}
                onClick={() => selectLead(lead.id)}
              >
                <strong>{leadLabel(lead)}</strong>
                <span>
                  {lead.platform} ·{" "}
                  {new Date(lead.received_at).toLocaleDateString()}
                </span>
                <em>{lead.form_label || lead.form_url}</em>
                <StageProgress stages={stages} stageStates={lead.stage_states || {}} />
              </button>
            ))}
          </div>
          <div className="prospect-pagination">
            <span>
              {total
                ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`
                : "No leads"}
            </span>
            <div>
              <SecondaryTextButton
                type="button"
                disabled={page === 1}
                onClick={() => { resetLeadSelection(); setPage((current) => current - 1); }}
              >
                Previous
              </SecondaryTextButton>
              <SecondaryTextButton
                type="button"
                disabled={page * pageSize >= total}
                onClick={() => { resetLeadSelection(); setPage((current) => current + 1); }}
              >
                Next
              </SecondaryTextButton>
            </div>
          </div>
        </aside>
        <section className="crm-detail lead-detail">
          {selected ? (
            <>
              <h2>{leadLabel(selected)}</h2>
              <StagePicker stages={stages} stageStates={selected.stage_states || {}} disabled={saving} onChange={(stageId) => updateLead("stage", "POST", { stageId })} />
              {actionStatus && !notesOpen && <p role="status">{actionStatus}</p>}
              <div className="crm-detail-actions">
                <ProspectIconAction name="edit" label="Edit lead" disabled={saving} onClick={() => { setEditStatus(""); setEditOpen(true); }} />
                <SecondaryTextButton type="button" onClick={() => { setActionStatus(""); setNotesOpen(true); }}>Notes ({selected.notes?.length || 0})</SecondaryTextButton>
                {leadWhatsappHref && (
                  <PrimaryTextButton
                    href={leadWhatsappHref}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open WhatsApp chat
                  </PrimaryTextButton>
                )}
                <SecondaryTextButton type="button" className="prospect-delete-action" disabled={saving} onClick={deleteLead}>Delete lead</SecondaryTextButton>
              </div>
              <dl className="crm-detail-grid">
                {[ ["Name", selected.name], ["Phone", selected.phone_number], ["Email", selected.email], ["Specialty", selected.specialty], ["Practice status", selected.practice_status], ["Form label", selected.form_label] ].map(([label, entry]) => {
                  const href = label === "Phone" ? phoneHref(entry) : label === "Email" && typeof entry === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.trim()) ? `mailto:${encodeURIComponent(entry.trim())}` : "";
                  return <div className="crm-detail-field" key={label}><dt>{label}</dt><dd>{href ? <a href={href}>{leadValue(entry)}</a> : leadValue(entry)}</dd></div>;
                })}
                <div className="crm-detail-field">
                  <dt>Platform</dt>
                  <dd>{selected.platform}</dd>
                </div>
                <div className="crm-detail-field">
                  <dt>Received</dt>
                  <dd>{new Date(selected.received_at).toLocaleString()}</dd>
                </div>
              </dl>
              <section className="lead-payload">
                <h3>Other fields</h3>
                <dl>
                  {Object.entries(extraFields).length ? (
                    Object.entries(extraFields).map(([key, entry]) => (
                      <div className="crm-detail-field" key={key}>
                        <dt>{labelForKey(key)}</dt>
                        <dd
                          className={
                            typeof entry === "object" && entry !== null
                              ? "lead-json-value"
                              : ""
                          }
                        >
                          {leadValue(entry)}
                        </dd>
                      </div>
                    ))
                  ) : (
                    <p>No other fields were provided.</p>
                  )}
                </dl>
              </section>
              <ProspectNotesDrawer subject="lead" open={notesOpen} prospect={{ ...selected, name: leadLabel(selected) }} draft={noteDraft} onDraftChange={setNoteDraft} onClose={() => setNotesOpen(false)} saving={saving} status={actionStatus}
                onAdd={async (event) => { event.preventDefault(); if (await updateLead("notes", "POST", { note: noteDraft })) setNoteDraft(""); }}
                onEdit={async (noteId, note, done) => { if (await updateLead("notes", "PATCH", { noteId, note })) done(); }}
                onDelete={(noteId) => updateLead("notes", "DELETE", { noteId })} />
              {editOpen && <LeadEditDrawer key={selected.id} lead={selected} onClose={() => setEditOpen(false)} onSave={saveLead} saving={saving} status={editStatus} />}
            </>
          ) : (
            <p>{linkedLeadState || "No lead selected."}</p>
          )}
        </section>
      </section>
    </>
  );
}
function ScrapePanel() {
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [keywordInput, setKeywordInput] = useState("");
  const [keywords, setKeywords] = useState([]);
  const [suggestedKeywords, setSuggestedKeywords] = useState([]);
  const [keywordPickerOpen, setKeywordPickerOpen] = useState(false);
  const [maxPlaces, setMaxPlaces] = useState("1000");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState("");
  const [scrapeHistory, setScrapeHistory] = useState([]);
  const [scrapeHistoryState, setScrapeHistoryState] = useState("");
  const [retriggeringScrapeId, setRetriggeringScrapeId] = useState("");
  const addKeywords = (input) => {
    const next = input
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (next.length)
      setKeywords((current) => [...new Set([...current, ...next])]);
    setKeywordInput("");
  };
  const cities = scrapeLocations[country] || [];
  useEffect(() => {
    fetch("/__directory-admin/scrape-keywords", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        return body.keywords;
      })
      .then((keywords) =>
        setSuggestedKeywords(Array.isArray(keywords) ? keywords : []),
      )
      .catch(() => {});
  }, []);
  const loadScrapeHistory = () =>
    fetch("/__directory-admin/scrapes/history", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        return body.requests;
      })
      .then((requests) => {
        setScrapeHistory(Array.isArray(requests) ? requests : []);
        setScrapeHistoryState("");
      })
      .catch((error) =>
        setScrapeHistoryState(
          error.message || "Could not load scrape history.",
        ),
      );
  useEffect(() => {
    loadScrapeHistory();
  }, []);
  const pendingKeywords = keywordInput
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const nextKeywords = [...new Set([...keywords, ...pendingKeywords])];
  const normalizedCountry = country.trim();
  const normalizedCity = city.trim();
  const validKeywords = nextKeywords.filter((keyword) => keyword.trim());
  const parsedMaxPlaces = Number(maxPlaces);
  const matchingSuggestions = suggestedKeywords.filter((item) => {
    const keyword = item.keyword || item.specialty || "";
    return (
      keyword
        .toLocaleLowerCase()
        .includes(keywordInput.trim().toLocaleLowerCase()) &&
      !keywords.includes(keyword)
    );
  });
  const chooseSuggestedKeyword = (keyword) => {
    setKeywords((current) => [...new Set([...current, keyword])]);
    setKeywordInput("");
    setKeywordPickerOpen(true);
  };
  const canSubmit = Boolean(
    normalizedCountry &&
    normalizedCity &&
    validKeywords.length &&
    validKeywords.length <= 20 &&
    Number.isInteger(parsedMaxPlaces) &&
    parsedMaxPlaces >= 1 &&
    parsedMaxPlaces <= 1000,
  );
  async function submit(event) {
    event.preventDefault();
    if (!canSubmit)
      return setStatus(
        "Choose a country, city, 1–20 keywords, and a maximum from 1 to 1,000 places.",
      );
    setKeywords(nextKeywords);
    setKeywordInput("");
    setStatus("");
    setSubmitting(true);
    try {
      const response = await fetch("/__directory-admin/scrapes/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          country,
          city,
          keywords: nextKeywords,
          max_places: parsedMaxPlaces,
        }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.error || "Could not start the scrape.");
      setCountry("");
      setCity("");
      setKeywords([]);
      setKeywordInput("");
      setKeywordPickerOpen(false);
      setMaxPlaces("1000");
      setStatus(
        body.result?.message ||
          "Scrape accepted. It has been added to your history.",
      );
      loadScrapeHistory();
    } catch (error) {
      setStatus(error.message || "Could not start the scrape.");
    } finally {
      setSubmitting(false);
    }
  }
  async function retriggerScrape(request) {
    if (retriggeringScrapeId) return;
    setRetriggeringScrapeId(request.id);
    setScrapeHistoryState("");
    setStatus("Retriggering scrape…");
    try {
      const response = await fetch("/__directory-admin/scrapes/create", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ country: request.country, city: request.city, keywords: request.keywords, max_places: request.max_places || 1000 }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not retrigger this scrape.");
      setStatus(body.result?.message || "Scrape retriggered. It has been added to your history.");
      loadScrapeHistory();
    } catch (error) {
      setScrapeHistoryState(error.message || "Could not retrigger this scrape.");
    } finally {
      setRetriggeringScrapeId("");
    }
  }
  return (
    <section className="workspace-panel scrape-panel">
      <span className="crm-kicker">DATA COLLECTION</span>
      <h1>Scrapes</h1>
      <p>
        Prepare a location-based scrape request. Your active workspace and
        profile IDs are attached securely by the server.
      </p>
      <form className="scrape-form" onSubmit={submit}>
        <label>
          Country
          <select
            value={country}
            onChange={(event) => {
              setCountry(event.target.value);
              setCity("");
            }}
          >
            <option value="">Select a country</option>
            {scrapeCountries.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label>
          City
          <input
            value={city}
            onChange={(event) => setCity(event.target.value)}
            list="scrape-city-options"
            placeholder="Select or enter a city"
            required
          />
          <datalist id="scrape-city-options">
            {cities.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </label>
        <label>
          Maximum places
          <input
            type="number"
            min="1"
            max="1000"
            step="1"
            inputMode="numeric"
            value={maxPlaces}
            onChange={(event) => setMaxPlaces(event.target.value)}
            required
          />
          <small>1 to 1,000 places per scrape.</small>
        </label>
        <div className="scrape-keyword-field">
          <span className="scrape-field-label">Keywords</span>
          <span className="scrape-tags">
            {keywords.map((item) => (
              <span className="scrape-tag" key={item}>
                <span>{item}</span>
                <button
                  className="scrape-tag-remove"
                  type="button"
                  aria-label={`Remove ${item}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setKeywords((current) =>
                      current.filter((keyword) => keyword !== item),
                    );
                  }}
                >
                  ×
                </button>
              </span>
            ))}
            <input
              id="scrape-keywords"
              aria-label="Keywords"
              value={keywordInput}
              onChange={(event) => {
                setKeywordInput(event.target.value);
                setKeywordPickerOpen(true);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === ",") {
                  event.preventDefault();
                  addKeywords(keywordInput);
                }
              }}
              onFocus={() => setKeywordPickerOpen(true)}
              onClick={() => setKeywordPickerOpen(true)}
              onBlur={() => {
                addKeywords(keywordInput);
                setKeywordPickerOpen(false);
              }}
              placeholder="Choose a saved keyword or type one"
            />
          </span>
          {keywordPickerOpen && matchingSuggestions.length > 0 && (
            <div className="scrape-keyword-picker" role="listbox">
              {matchingSuggestions.map((item) => {
                const keyword = item.keyword || item.specialty;
                const description = item.description || item.definition || "";
                return (
                  <button
                    type="button"
                    key={keyword}
                    className="scrape-keyword-option"
                    title={description}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      chooseSuggestedKeyword(keyword);
                    }}
                    onClick={(event) => {
                      if (event.detail === 0) chooseSuggestedKeyword(keyword);
                    }}
                  >
                    {keyword}
                  </button>
                );
              })}
            </div>
          )}
          <small>
            Choose a saved suggestion, or press Enter/comma for a manual
            keyword.
          </small>
        </div>
        <input type="hidden" name="keywords" value={keywords.join(",")} />
        <PrimaryTextButton type="submit" disabled={submitting || !canSubmit}>
          {submitting ? "Starting scrape…" : "Start a scrape"}
        </PrimaryTextButton>
        {status && (
          <p className="scrape-status" role="status">
            {status}
          </p>
        )}
      </form>
      <section
        className="scrape-history"
        aria-labelledby="scrape-history-title"
      >
        <div className="scrape-history-heading">
          <div>
            <span className="crm-kicker">YOUR ACTIVITY</span>
            <h2 id="scrape-history-title">Scrape history</h2>
          </div>
          <SecondaryTextButton type="button" onClick={loadScrapeHistory}>
            Refresh
          </SecondaryTextButton>
        </div>
        {scrapeHistoryState ? (
          <p className="scrape-history-state" role="status">
            {scrapeHistoryState}
          </p>
        ) : scrapeHistory.length ? (
          <div className="scrape-history-list">
            {scrapeHistory.map((request) => (
              <article key={request.id}>
                <div>
                  <strong>
                    {request.city}, {request.country}
                  </strong>
                  <span>
                    {Array.isArray(request.keywords)
                      ? request.keywords.join(" · ")
                      : "No keywords recorded"}
                  </span>
                </div>
                <div className="scrape-history-meta">
                  <div>
                  <em>{request.status}</em>
                  <small>
                    {request.max_places || 1000} places ·{" "}
                    {new Date(request.created_at).toLocaleString()}
                  </small>
                  </div>
                  <ProspectIconAction
                    name="refresh"
                    className="scrape-history-retrigger"
                    label={`Retrigger scrape for ${request.city}, ${request.country}`}
                    onClick={() => retriggerScrape(request)}
                    disabled={retriggeringScrapeId === request.id}
                  />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="scrape-history-state">
            No scrapes have been launched by you in this workspace yet.
          </p>
        )}
      </section>
    </section>
  );
}
function Panel({ section, practices, whatsappTemplate, stages, leadsNavigationKey }) {
  if (section === "rdv") return <AppointmentRequestsPanel />;
  if (section === "leads")
    return <IntakeLeadsPanel key={leadsNavigationKey} whatsappTemplate={whatsappTemplate} stages={stages} />;
  if (section === "clients")
    return (
      <section className="workspace-panel">
        <span className="crm-kicker">CUSTOMER RELATIONSHIP</span>
        <h1>Clients</h1>
        <p>
          {practices.filter((item) => item.status === "Client").length}{" "}
          converted client(s).
        </p>
      </section>
    );
  if (section === "scrapes") return <ScrapePanel />;
  if (section === "copywriting") return <CopywritingPanel />;
  if (section === "routes") return <RoutePlannerPanel stages={stages} />;
  return <TemplatePanel section={section} />;
}
export default function Workspace({ user, onSignOut }) {
  const stagesKey = `scrapingma-stages-${user.id}`;
  const [stages, setStages] = useState(() => readStages(stagesKey));
  const [items, setItems] = useState([]);
  const [prospectListVersion, setProspectListVersion] = useState(0);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 25;
  const hasLoadedProspectsRef = useRef(false);
  const [selectedId, setSelectedId] = useState("");
  const [routeProspectId, setRouteProspectId] = useState(() =>
    prospectIdForPath(window.location.pathname),
  );
  const [isDirectProspectRoute, setIsDirectProspectRoute] = useState(() =>
    Boolean(prospectIdForPath(window.location.pathname)),
  );
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [createdAfter, setCreatedAfter] = useState("");
  const [createdBefore, setCreatedBefore] = useState("");
  const [sort, setSort] = useState("name_asc");
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const categoryFilterRef = useRef(null);
  const [cityOptions, setCityOptions] = useState([]);
  const [cityFilter, setCityFilter] = useState("");
  const cityFilterRef = useRef(null);
  const [section, setSection] = useState(() =>
    sectionForPath(window.location.pathname),
  );
  const [leadsNavigationKey, setLeadsNavigationKey] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [loadingPlaces, setLoadingPlaces] = useState(true);
  const [avatar, setAvatar] = useState("");
  const [whatsappTemplate, setWhatsappTemplate] = useState("Hello {{name}},");
  const [notesOpen, setNotesOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteState, setNoteState] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [savingStage, setSavingStage] = useState(false);
  const [prospectEditorOpen, setProspectEditorOpen] = useState(false);
  const [savingProspect, setSavingProspect] = useState(false);
  const [prospectEditState, setProspectEditState] = useState("");
  const [requestingCliniqproDeletion, setRequestingCliniqproDeletion] = useState(false);
  useEffect(() => {
    const onSettingsDirtyChange = (event) =>
      setSettingsDirty(Boolean(event.detail));
    window.addEventListener("settings-dirty-change", onSettingsDirtyChange);
    return () =>
      window.removeEventListener(
        "settings-dirty-change",
        onSettingsDirtyChange,
      );
  }, []);
  useEffect(() => {
    const closeFilterMenus = (event) => {
      if (!categoryFilterRef.current?.contains(event.target)) {
        categoryFilterRef.current?.removeAttribute("open");
      }
      if (!cityFilterRef.current?.contains(event.target)) {
        cityFilterRef.current?.removeAttribute("open");
      }
    };

    document.addEventListener("pointerdown", closeFilterMenus);
    return () => document.removeEventListener("pointerdown", closeFilterMenus);
  }, []);
  useEffect(() => {
    const onPopState = () => {
      const nextSection = sectionForPath(window.location.pathname);
      if (
        section === "settings" &&
        settingsDirty &&
        nextSection !== "settings"
      ) {
        if (
          !window.confirm(
            "You have unsaved stage changes. Leave Settings without saving them?",
          )
        ) {
          window.history.pushState(null, "", "/settings");
          return;
        }
        setSettingsDirty(false);
      }
      setSection(nextSection);
      const nextProspectId = prospectIdForPath(window.location.pathname);
      setRouteProspectId(nextProspectId);
      setIsDirectProspectRoute(Boolean(nextProspectId));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [section, settingsDirty]);
  useEffect(() => {
    if (section !== "settings" || !settingsDirty) return;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [section, settingsDirty]);
  useEffect(() => {
    fetch("/__directory-admin/stages", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        return body.stages;
      })
      .then(async (storedStages) => {
        if (storedStages.length) return storedStages;
        const idResponse = await fetch("/__directory-admin/stages/ids", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ names: defaultStageNames }),
        });
        const idBody = await idResponse.json();
        if (!idResponse.ok) throw new Error(idBody.error);
        const saveResponse = await fetch("/__directory-admin/stages", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ stages: idBody.stages }),
        });
        const saveBody = await saveResponse.json();
        if (!saveResponse.ok) throw new Error(saveBody.error);
        return saveBody.stages;
      })
      .then((storedStages) => {
        setStages(storedStages);
        localStorage.setItem(stagesKey, JSON.stringify(storedStages));
      })
      .catch((error) =>
        setMessage(error.message || "Could not load prospect stages."),
      );
  }, [stagesKey]);
  useEffect(() => {
    fetch("/__directory-admin/templates/whatsapp", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        return body.template;
      })
      .then((template) => {
        if (template?.content) setWhatsappTemplate(template.content);
      })
      .catch(() => {
        /* A local fallback keeps click-to-chat available. */
      });
  }, []);
  useEffect(() => {
    fetch("/__directory-admin/prospect-categories", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        return body.categories;
      })
      .then((categories) => setCategoryOptions(categories))
      .catch(() => setCategoryOptions([]));
  }, []);
  useEffect(() => {
    fetch("/__directory-admin/prospect-cities", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        return body.cities;
      })
      .then((cities) => setCityOptions(cities))
      .catch(() => setCityOptions([]));
  }, []);
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timeout);
  }, [query]);
  useEffect(() => {
    const needsRouteLookup = Boolean(routeProspectId) && isDirectProspectRoute;
    const controller = new AbortController();
    let isCurrentRequest = true;
    if (!hasLoadedProspectsRef.current) setLoadingPlaces(true);
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      q: debouncedQuery,
    });
    if (statusFilter) params.set("stageId", statusFilter);
    if (createdAfter) params.set("createdAfter", createdAfter);
    if (createdBefore) params.set("createdBefore", createdBefore);
    if (sort !== "name_asc") params.set("sort", sort);
    if (cityFilter) params.set("city", cityFilter);
    if (selectedCategories.length)
      params.set("categories", JSON.stringify(selectedCategories));
    if (needsRouteLookup) params.set("prospectId", routeProspectId);
    fetch(`/__directory-admin/places?${params}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        return body;
      })
      .then(({ places, total: nextTotal, page: nextPage }) => {
        if (!isCurrentRequest) return;
        setTotal(nextTotal);
        setPage(nextPage);
        const next = places.map((place, index) =>
          normalize(place, index, stages),
        );
        setItems(next);
        setSelectedId(
          routeProspectId
            ? next.find((item) => item.id === routeProspectId)?.id || ""
            : next[0]?.id || "",
        );
        setMessage(`${next.length} prospect(s) loaded.`);
      })
      .catch((error) => {
        if (isCurrentRequest && error.name !== "AbortError")
          setMessage(error.message || "Could not load prospects.");
      })
      .finally(() => {
        if (isCurrentRequest) {
          hasLoadedProspectsRef.current = true;
          setLoadingPlaces(false);
        }
      });
    return () => {
      isCurrentRequest = false;
      controller.abort();
    };
  }, [
    page,
    debouncedQuery,
    statusFilter,
    createdAfter,
    createdBefore,
    sort,
    cityFilter,
    selectedCategories,
    routeProspectId,
    isDirectProspectRoute,
    prospectListVersion,
    stages,
  ]);
  const selected = items.find((item) => item.id === selectedId);
  const phone = selected
    ? value(selected.raw, ["phone", "phoneUnformatted", "phone_unformatted"])
    : "";
  const prospectWhatsappHref = selected
    ? whatsappHref(
        value(selected.raw, [
          "whatsapp_phone",
          "whatsapp",
          "phone",
          "phoneUnformatted",
          "phone_unformatted",
        ]),
        applyWhatsappTemplate(whatsappTemplate, selected.name),
      )
    : "";
  const detail = selected
    ? [
        [
          "Phone",
          phone ? (
            <a
              href={phoneHref(phone)}
              aria-label={`Call ${formatPhone(phone)}`}
            >
              {formatPhone(phone)}
            </a>
          ) : (
            ""
          ),
        ],
        ["Email", value(selected.raw, ["email"])],
        ["WhatsApp", value(selected.raw, ["whatsapp_phone", "whatsapp"])],
        ["Website", value(selected.raw, ["website"])],
        ["Hours", value(selected.raw, ["hours"])],
        ["Services", value(selected.raw, ["services"])],
        ["Languages", value(selected.raw, ["languages"])],
        ["Last verified", value(selected.raw, ["last_verified", "scrapedAt"])],
      ]
    : [];
  function navigate(item, event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    if (section === "settings" && settingsDirty && item.id !== "settings") {
      if (
        !window.confirm(
          "You have unsaved stage changes. Leave Settings without saving them?",
        )
      )
        return;
      setSettingsDirty(false);
    }
    if (window.location.pathname !== item.path)
      window.history.pushState(null, "", item.path);
    if (item.id === "leads") setLeadsNavigationKey((current) => current + 1);
    setSection(item.id);
    setRouteProspectId(item.id === "prospects" ? "" : prospectIdForPath(item.path));
    setIsDirectProspectRoute(false);
  }
  function selectProspect(item) {
    const path = `/prospects/${encodeURIComponent(item.id)}`;
    if (window.location.pathname !== path)
      window.history.pushState(null, "", path);
    setPage(1);
    setRouteProspectId(item.id);
    setIsDirectProspectRoute(false);
    setSelectedId(item.id);
  }
  useEffect(() => {
    fetch("/__directory-admin/profile", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        return body;
      })
      .then((profile) => setAvatar(profile.avatarUrl || ""))
      .catch((error) =>
        setMessage(error.message || "Could not load profile image."),
      );
  }, []);
  async function upload(file) {
    if (
      !file ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setMessage("Upload a PNG, JPEG, or WebP image up to 2 MB.");
      return;
    }
    const form = new FormData();
    form.append("avatar", file);
    try {
      const response = await fetch("/__directory-admin/profile/avatar", {
        method: "POST",
        body: form,
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setAvatar(body.avatarUrl || "");
      setMessage("Profile image saved.");
    } catch (error) {
      setMessage(error.message || "Could not save profile image.");
    }
  }
  async function saveStages(nextStages) {
    const next = nextStages
      .map((stage) => ({ ...stage, name: stage.name.trim() }))
      .filter(
        (stage, index, all) =>
          stage.name &&
          all.findIndex(
            (item) => item.name.toLowerCase() === stage.name.toLowerCase(),
          ) === index,
      );
    if (!next.length) {
      const error = new Error("Add at least one prospect stage.");
      setMessage(error.message);
      throw error;
    }
    const response = await fetch("/__directory-admin/stages", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ stages: next }),
    });
    const body = await response.json();
    if (!response.ok) {
      const error = new Error(body.error || "Could not save stages.");
      setMessage(error.message);
      throw error;
    }
    setStages(body.stages);
    localStorage.setItem(stagesKey, JSON.stringify(body.stages));
    return body.stages;
  }
  async function setStageCompletion(stageId) {
    if (!selected || savingStage) return;
    setSavingStage(true);
    try {
      const response = await fetch(
        "/__directory-admin/prospect-workflows/stage",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ prospectId: selected.id, stageId, completed: true }),
        },
      );
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setItems((current) =>
        current.map((item) =>
          item.id === selected.id
            ? {
                ...item,
                stageStates: body.stageStates,
                status:
                  [...stages]
                    .reverse()
                    .find((stage) => body.stageStates[stage.id] === true)
                    ?.name || "Not started",
              }
            : item,
        ),
      );
    } catch (error) {
      setMessage(error.message || "Could not update this stage.");
    } finally {
      setSavingStage(false);
    }
  }
  async function setProspectPaused(paused) {
    if (!selected) return;
    try {
      const response = await fetch(
        "/__directory-admin/prospect-workflows/pause",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ prospectId: selected.id, paused }),
        },
      );
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setItems((current) =>
        current.map((item) =>
          item.id === selected.id
            ? {
                ...item,
                isPaused: body.isPaused,
                status: body.isPaused
                  ? "Paused"
                  : [...stages].reverse().find((stage) => item.stageStates[stage.id] === true)
                    ?.name || "To contact",
              }
            : item,
        ),
      );
      setMessage(body.isPaused ? "Prospect paused." : "Prospect resumed.");
    } catch (error) {
      setMessage(error.message || "Could not update this prospect.");
    }
  }
  async function deleteProspect() {
    if (
      !selected ||
      !window.confirm(
        `Delete ${selected.name} permanently? This cannot be undone.`,
      )
    )
      return;
    try {
      const response = await fetch(
        `/__directory-admin/prospects/${encodeURIComponent(selected.id)}`,
        { method: "DELETE", headers: { Accept: "application/json" } },
      );
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      const remaining = items.filter((item) => item.id !== selected.id);
      setItems(remaining);
      setTotal((current) => Math.max(0, current - 1));
      setSelectedId(remaining[0]?.id || "");
      setRouteProspectId("");
      setIsDirectProspectRoute(false);
      window.history.pushState(null, "", "/prospects");
      setMessage("Prospect deleted.");
    } catch (error) {
      setMessage(error.message || "Could not delete this prospect.");
    }
  }
  async function addProspectNote(event) {
    event.preventDefault();
    if (!selected || !noteDraft.trim() || savingNote) return;
    setSavingNote(true);
    setNoteState("");
    try {
      const response = await fetch(
        "/__directory-admin/prospect-workflows/notes",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ prospectId: selected.id, note: noteDraft }),
        },
      );
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setItems((current) =>
        current.map((item) =>
          item.id === selected.id ? { ...item, notes: body.notes } : item,
        ),
      );
      setNoteDraft("");
    } catch (error) {
      setNoteState(error.message || "Could not save the note.");
    } finally {
      setSavingNote(false);
    }
  }
  async function updateProspectNote(noteId, note, onComplete) {
    if (!selected || !note.trim() || savingNote) return;
    setSavingNote(true);
    setNoteState("");
    try {
      const response = await fetch("/__directory-admin/prospect-workflows/notes", {
        method: "PATCH", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ prospectId: selected.id, noteId, note }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setItems((current) => current.map((item) => item.id === selected.id ? { ...item, notes: body.notes } : item));
      onComplete?.();
    } catch (error) { setNoteState(error.message || "Could not update the note."); }
    finally { setSavingNote(false); }
  }
  async function deleteProspectNote(noteId) {
    if (!selected || savingNote || !window.confirm("Delete this note?")) return;
    setSavingNote(true);
    setNoteState("");
    try {
      const response = await fetch("/__directory-admin/prospect-workflows/notes", {
        method: "DELETE", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ prospectId: selected.id, noteId }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setItems((current) => current.map((item) => item.id === selected.id ? { ...item, notes: body.notes } : item));
    } catch (error) { setNoteState(error.message || "Could not delete the note."); }
    finally { setSavingNote(false); }
  }
  async function updateProspect(changes) {
    if (!selected || savingProspect) return;
    setSavingProspect(true);
    setProspectEditState("");
    try {
      const response = await fetch(`/__directory-admin/prospects/${encodeURIComponent(selected.id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ changes }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setItems((current) => current.map((item) => item.id === selected.id ? {
        ...item, raw: { ...item.raw, ...changes }, name: changes.title || item.name,
        city: changes.city || item.city, specialty: changes.categoryName || item.specialty,
      } : item));
      setProspectEditorOpen(false);
      setMessage("Prospect updated.");
    } catch (error) { setProspectEditState(error.message || "Could not update this prospect."); }
    finally { setSavingProspect(false); }
  }
  async function requestCliniqproProfileDeletion() {
    if (!selected || requestingCliniqproDeletion || !window.confirm(`Request deletion of ${selected.name}'s CliniqPro profile? The prospect record will be kept.`)) return;
    setRequestingCliniqproDeletion(true);
    try {
      const response = await fetch("/__directory-admin/cliniqpro-profile-deletion-requests", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ prospectId: selected.id }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setItems((current) => current.map((item) => item.id === selected.id ? { ...item, cliniqproProfileDeletionStatus: body.request.status } : item));
      setMessage(body.existing ? "CliniqPro profile deletion was already requested." : "CliniqPro profile deletion requested.");
    } catch (error) { setMessage(error.message || "Could not request CliniqPro profile deletion."); }
    finally { setRequestingCliniqproDeletion(false); }
  }
  async function importProspects(records) {
    const response = await fetch("/__directory-admin/places/import", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ records }),
    });
    const body = await response.json();
    if (!response.ok)
      throw new Error(body.error || "Could not import prospects.");
    setPage(1);
    setQuery("");
    setProspectListVersion((current) => current + 1);
    setMessage(`${body.imported} prospect(s) imported.`);
    return { ok: true, message: `${body.imported} prospect(s) imported.` };
  }
  if (section === "prospects" && !loadingPlaces)
    return (
      <div className={`app-shell${collapsed ? " sidebar-collapsed" : ""}`}>
        <aside className="app-sidebar">
          <div className="sidebar-top">
            <a className="app-brand" href="/prospects">
              <img src="/assets/icons/favicon.svg" alt="Scraping.ma" />
              <span className="app-brand-name">
                Scraping<span className="app-brand-domain">.ma</span>
              </span>
            </a>
            <button
              className="sidebar-toggle"
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              aria-label="Toggle sidebar"
            >
              ☰
            </button>
          </div>
          <nav aria-label="Primary navigation">
            {navigation.map((item) => (
              <a
                key={item.id}
                href={item.path}
                title={item.label}
                className={section === item.id ? "active" : ""}
                onClick={(event) => navigate(item, event)}
              >
                <span className="nav-icon">
                  <NavigationIcon name={item.icon} />
                </span>
                <b>{item.label}</b>
              </a>
            ))}
          </nav>
          <div className="app-user">
            <button
              type="button"
              className="app-avatar"
              onClick={() => {
                const settings = navigation.find(
                  (item) => item.id === "settings",
                );
                navigate(settings, {
                  preventDefault() {},
                  metaKey: false,
                  ctrlKey: false,
                  shiftKey: false,
                  altKey: false,
                });
              }}
              aria-label="Open settings"
            >
              {avatar ? <img src={avatar} alt="" /> : "CP"}
            </button>
            <div>
              <strong>{user.email}</strong>
              <span>Workspace</span>
            </div>
            <button type="button" className="app-signout" onClick={onSignOut}>
              Sign out
            </button>
          </div>
        </aside>
        <main className="crm-shell" id="top">
          <header className="crm-header">
            <h1>Prospects</h1>
            <ManualRecordPanel kind="prospect" fields={prospectImportFields} onSave={importProspects} />
            <ImportRecordsPanel kind="prospects" fields={prospectImportFields} onImport={importProspects} />
          </header>
          <p className="crm-load-state" role="status">
            {message}
          </p>
          <div className="prospect-controls">
          <FilterPanel entity="prospects" activeCount={[query, statusFilter, createdAfter, createdBefore, cityFilter].filter(Boolean).length + selectedCategories.length}>
            <label>
              Search
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="Name, city, or specialty"
              />
            </label>
            <label>
              Status
              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                {stages.map((stage) => (
                  <option value={stage.id} key={stage.id}>
                    {stage.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Created after
              <input
                type="date"
                value={createdAfter}
                onChange={(event) => {
                  setCreatedAfter(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label>
              Created before
              <input
                type="date"
                value={createdBefore}
                onChange={(event) => {
                  setCreatedBefore(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <div className="prospect-category-field">
              <span>City</span>
              <details ref={cityFilterRef} className="prospect-category-filter">
                <summary>{cityFilter || "All cities"}</summary>
                <div>
                  <label>
                    <input
                      type="radio"
                      name="prospect-city"
                      checked={!cityFilter}
                      onChange={() => {
                        setCityFilter("");
                        setPage(1);
                      }}
                    />
                    All cities
                  </label>
                  {cityOptions.map((city) => (
                    <label key={city}>
                      <input
                        type="radio"
                        name="prospect-city"
                        checked={cityFilter === city}
                        onChange={() => {
                          setCityFilter(city);
                          setPage(1);
                        }}
                      />
                      {city}
                    </label>
                  ))}
                </div>
              </details>
            </div>
            <div className="prospect-category-field">
              <span>Category</span>
              <details ref={categoryFilterRef} className="prospect-category-filter">
                <summary>
                  {selectedCategories.length
                    ? `${selectedCategories.length} selected`
                    : "All categories"}
                </summary>
                <div>
                  {categoryOptions.length ? (
                    categoryOptions.map((category) => (
                      <label key={category}>
                        <input
                          type="checkbox"
                          checked={selectedCategories.includes(category)}
                          onChange={() => {
                            setSelectedCategories((current) =>
                              current.includes(category)
                                ? current.filter((item) => item !== category)
                                : [...current, category],
                            );
                            setPage(1);
                          }}
                        />
                        {category}
                      </label>
                    ))
                  ) : (
                    <span>No categories available</span>
                  )}
                </div>
              </details>
            </div>
          </FilterPanel>
          <SortingPanel entity="prospects" value={sort} options={prospectSortOptions} onChange={(next) => { setSort(next); setPage(1); }} />
          </div>
          <section className="crm-workspace">
            <aside>
              <div className="crm-practice-list">
                {items.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    className={`${item.id === selected?.id ? "active" : ""}${item.isPaused ? " is-paused" : ""}`}
                    onClick={() => selectProspect(item)}
                  >
                    <strong>{item.name}</strong>
                    <span>
                      {item.city} · {item.specialty}
                    </span>
                    <em>{item.status}</em>
                    <StageProgress stages={stages} stageStates={item.stageStates} />
                  </button>
                ))}
              </div>
              <div className="prospect-pagination">
                <span>
                  {total
                    ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`
                    : "No prospects"}
                </span>
                <div>
                  <SecondaryTextButton
                    type="button"
                    disabled={page === 1}
                    onClick={() => setPage((current) => current - 1)}
                  >
                    Previous
                  </SecondaryTextButton>
                  <SecondaryTextButton
                    type="button"
                    disabled={page * pageSize >= total}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Next
                  </SecondaryTextButton>
                </div>
              </div>
            </aside>
            <section className="crm-detail">
              {selected ? (
                <>
                  <span className="crm-kicker">PRACTICE PROFILE</span>
                  <h2>{selected.name}</h2>
                  <div className="crm-prospect-location">
                    <p>
                      {selected.specialty} · {selected.city}
                    </p>
                    <div className="crm-map-actions">
                    <ProspectIconAction
                      name="edit"
                      label="Edit prospect"
                      onClick={() => {
                        setProspectEditState("");
                        setProspectEditorOpen(true);
                      }}
                    />
                    {value(selected.raw, [
                      "google_maps_url",
                      "url_maps",
                      "maps_url",
                    ]) && (
                      <ProspectIconAction
                        name="maps"
                        label="Open in Maps"
                        href={value(selected.raw, [
                          "google_maps_url",
                          "url_maps",
                          "maps_url",
                        ])}
                        target="_blank"
                        rel="noreferrer"
                      />
                    )}
                    {webUrl(value(selected.raw, ["cliniqpro_url"])) && (
                      <ProspectIconAction
                        name="external"
                        label="Open CliniqPro intake form"
                        href={webUrl(value(selected.raw, ["cliniqpro_url"]))}
                      />
                    )}
                    {prospectWhatsappHref && (
                      <ProspectIconAction
                        name="whatsapp"
                        label="Open WhatsApp chat"
                        href={prospectWhatsappHref}
                      />
                    )}
                    </div>
                  </div>
                  <section className="crm-prospect-stage" aria-label="Prospect pipeline stage">
                    <div className="crm-prospect-stage-summary">
                      <span>Progress</span>
                      <StageProgress stages={stages} stageStates={selected.stageStates} />
                    </div>
                    <StagePicker
                      stages={stages}
                      stageStates={selected.stageStates}
                      onChange={setStageCompletion}
                      disabled={savingStage}
                    />
                  </section>
                  <div className="crm-detail-actions">
                    {webUrl(value(selected.raw, ["website"])) && (
                      <SecondaryTextButton
                        href={webUrl(value(selected.raw, ["website"]))}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Visit website
                      </SecondaryTextButton>
                    )}
                    <SecondaryTextButton
                      type="button"
                      onClick={() => {
                        setNoteDraft("");
                        setNoteState("");
                        setNotesOpen(true);
                      }}
                    >
                      Notes{selected.notes.length ? ` (${selected.notes.length})` : ""}
                    </SecondaryTextButton>
                    <SecondaryTextButton
                      type="button"
                      onClick={() => setProspectPaused(!selected.isPaused)}
                    >
                      {selected.isPaused ? "Resume prospect" : "Pause prospect"}
                    </SecondaryTextButton>
                    {webUrl(value(selected.raw, ["cliniqpro_url"])) && (
                      <SecondaryTextButton
                        className="cliniqpro-profile-delete-action"
                        type="button"
                        disabled={requestingCliniqproDeletion || Boolean(selected.cliniqproProfileDeletionStatus)}
                        onClick={requestCliniqproProfileDeletion}
                      >
                        {selected.cliniqproProfileDeletionStatus
                          ? "CliniqPro deletion requested"
                          : requestingCliniqproDeletion
                            ? "Requesting…"
                            : "Delete CliniqPro profile"}
                      </SecondaryTextButton>
                    )}
                    <SecondaryTextButton
                      className="prospect-delete-action"
                      onClick={deleteProspect}
                    >
                      Delete prospect
                    </SecondaryTextButton>
                  </div>
                  <ProfileAnalyticsPanel key={selected.id} prospectId={selected.id} profileUrl={selected.raw.cliniqpro_url} />
                  <dl className="crm-detail-grid">
                    {detail
                      .filter(([, item]) => item)
                      .map(([label, item]) => (
                        <div className="crm-detail-field" key={label}>
                          <dt>{label}</dt>
                          <dd>{item}</dd>
                        </div>
                      ))}
                  </dl>
                  {value(selected.raw, ["description", "about"]) && (
                    <section className="crm-description">
                      <h3>About</h3>
                      <p>{value(selected.raw, ["description", "about"])}</p>
                    </section>
                  )}
                  <ProspectNotesDrawer
                    open={notesOpen}
                    prospect={selected}
                    draft={noteDraft}
                    onDraftChange={setNoteDraft}
                    onAdd={addProspectNote}
                    onEdit={updateProspectNote}
                    onDelete={deleteProspectNote}
                    onClose={() => setNotesOpen(false)}
                    saving={savingNote}
                    status={noteState}
                  />
                  <ProspectEditDrawer
                    open={prospectEditorOpen}
                    prospect={selected}
                    onClose={() => setProspectEditorOpen(false)}
                    onSave={updateProspect}
                    saving={savingProspect}
                    status={prospectEditState}
                  />
                </>
              ) : (
                <p>No place selected.</p>
              )}
            </section>
          </section>
        </main>
      </div>
    );
  return (
    <div className={`app-shell${collapsed ? " sidebar-collapsed" : ""}`}>
      <aside className="app-sidebar">
        <div className="sidebar-top">
          <a className="app-brand" href="/prospects">
            <img src="/assets/icons/favicon.svg" alt="Scraping.ma" />
            <span className="app-brand-name">
              Scraping<span className="app-brand-domain">.ma</span>
            </span>
          </a>
          <button
            className="sidebar-toggle"
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label="Toggle sidebar"
          >
            ☰
          </button>
        </div>
        <nav aria-label="Primary navigation">
          {navigation.map((item) => (
            <a
              key={item.id}
              href={item.path}
              title={item.label}
              className={section === item.id ? "active" : ""}
              onClick={(event) => navigate(item, event)}
            >
              <span className="nav-icon">
                <NavigationIcon name={item.icon} />
              </span>
              <b>{item.label}</b>
            </a>
          ))}
        </nav>
        <div className="app-user">
          <button
            type="button"
            className="app-avatar"
            onClick={() => {
              const settings = navigation.find(
                (item) => item.id === "settings",
              );
              navigate(settings, {
                preventDefault() {},
                metaKey: false,
                ctrlKey: false,
                shiftKey: false,
                altKey: false,
              });
            }}
            aria-label="Open settings"
          >
            {avatar ? <img src={avatar} alt="" /> : "CP"}
          </button>
          <div>
            <strong>{user.email}</strong>
            <span>Workspace</span>
          </div>
          <button type="button" className="app-signout" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="crm-shell" id="top">
        {loadingPlaces ? (
          <LoadingIndicator label="Loading places…" />
        ) : section === "settings" ? (
          <SettingsPanel
            avatar={avatar}
            onUpload={upload}
            stages={stages}
            onSaveStages={saveStages}
          />
        ) : section !== "prospects" ? (
          <Panel
            section={section}
            practices={items}
            whatsappTemplate={whatsappTemplate}
            stages={stages}
            leadsNavigationKey={leadsNavigationKey}
          />
        ) : (
          <>
            <header className="crm-header">
              <h1>Prospects</h1>
              <ManualRecordPanel kind="prospect" fields={prospectImportFields} onSave={importProspects} />
            <ImportRecordsPanel kind="prospects" fields={prospectImportFields} onImport={importProspects} />
            </header>
            <section className="crm-summary" aria-label="Prospect summary">
              {stages.map((stage) => (
                <article key={stage.id}>
                  <span>{stage.name}</span>
                  <strong>{counts[stage.id]}</strong>
                </article>
              ))}
            </section>
            <p className="crm-load-state" role="status">
              {message}
            </p>
            <section className="crm-workspace">
              <aside>
                <div className="prospect-filters">
                  <label>
                    Search
                    <input
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setPage(1);
                      }}
                      placeholder="Name, city, or specialty"
                    />
                  </label>
                  <label>
                    Status
                    <select
                      value={statusFilter}
                      onChange={(event) => {
                        setStatusFilter(event.target.value);
                        setPage(1);
                      }}
                    >
                      <option value="">All statuses</option>
                      {stages.map((stage) => (
                        <option value={stage.id} key={stage.id}>
                          {stage.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="crm-practice-list">
                  {matches.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className={item.id === selected?.id ? "active" : ""}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <strong>{item.name}</strong>
                      <span>
                        {item.city} · {item.specialty}
                      </span>
                      <em>{item.status}</em>
                    </button>
                  ))}
                </div>
                <div className="prospect-pagination">
                  <span>
                    {total
                      ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`
                      : "No prospects"}
                  </span>
                  <div>
                    <SecondaryTextButton
                      type="button"
                      disabled={page === 1}
                      onClick={() => setPage((current) => current - 1)}
                    >
                      Previous
                    </SecondaryTextButton>
                    <SecondaryTextButton
                      type="button"
                      disabled={page * pageSize >= total}
                      onClick={() => setPage((current) => current + 1)}
                    >
                      Next
                    </SecondaryTextButton>
                  </div>
                </div>
              </aside>
              <section className="crm-detail">
                {selected ? (
                  <>
                    <span className="crm-kicker">PRACTICE PROFILE</span>
                    <h2>{selected.name}</h2>
                    <p>
                      {selected.specialty} · {selected.city}
                    </p>
                    <div className="crm-detail-actions">
                      <div className="crm-map-actions">
                      {value(selected.raw, [
                        "google_maps_url",
                        "url_maps",
                        "maps_url",
                      ]) && (
                        <ProspectIconAction
                          name="maps"
                          label="Open in Maps"
                          href={value(selected.raw, [
                            "google_maps_url",
                            "url_maps",
                            "maps_url",
                          ])}
                          target="_blank"
                          rel="noreferrer"
                        />
                      )}
                      {webUrl(value(selected.raw, ["cliniqpro_url"])) && (
                        <ProspectIconAction
                          name="external"
                          label="Open CliniqPro intake form"
                          href={webUrl(value(selected.raw, ["cliniqpro_url"]))}
                        />
                      )}
                      {prospectWhatsappHref && (
                        <ProspectIconAction
                          name="whatsapp"
                          label="Open WhatsApp chat"
                          href={prospectWhatsappHref}
                        />
                      )}
                      </div>
                      {webUrl(value(selected.raw, ["website"])) && (
                        <SecondaryTextButton
                          href={webUrl(value(selected.raw, ["website"]))}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Visit website
                        </SecondaryTextButton>
                      )}
                    </div>
                    <dl className="crm-detail-grid">
                      {detail
                        .filter(([, item]) => item)
                        .map(([label, item]) => (
                          <div className="crm-detail-field" key={label}>
                            <dt>{label}</dt>
                            <dd>{item}</dd>
                          </div>
                        ))}
                    </dl>
                    {value(selected.raw, ["description", "about"]) && (
                      <section className="crm-description">
                        <h3>About</h3>
                        <p>{value(selected.raw, ["description", "about"])}</p>
                      </section>
                    )}
                  </>
                ) : (
                  <p>No place selected.</p>
                )}
              </section>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
