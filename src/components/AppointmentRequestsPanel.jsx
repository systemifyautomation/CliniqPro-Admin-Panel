import { useEffect, useState } from "react";
import { SecondaryTextButton } from "./Buttons";
import FilterPanel from "./FilterPanel";
import SortingPanel from "./SortingPanel";

const sortOptions = [
  { value: "newest", label: "Received: newest first", summary: "Newest first" },
  { value: "oldest", label: "Received: oldest first", summary: "Oldest first" },
];
const display = (value) => value == null || value === "" || (Array.isArray(value) && !value.length) ? "—" : Array.isArray(value) ? value.join(", ") : String(value);
const dateTime = (value) => value && !Number.isNaN(Date.parse(value)) ? new Date(value).toLocaleString() : "—";
const requestTitle = (request) => request.patient_full_name?.trim() || "Appointment request";
function Fields({ entries }) {
  return <dl>{entries.map(([label, value, href]) => <div className="crm-detail-field" key={label}><dt>{label}</dt><dd>{href ? <a href={href} {...(href.startsWith("https://") || href.startsWith("http://") ? { target: "_blank", rel: "noreferrer" } : {})}>{display(value)}</a> : display(value)}</dd></div>)}</dl>;
}
export default function AppointmentRequestsPanel() {
  const [requests, setRequests] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [sort, setSort] = useState("newest");
  const [receivedAfter, setReceivedAfter] = useState("");
  const [receivedBefore, setReceivedBefore] = useState("");
  const [message, setMessage] = useState("Loading RDV requests…");
  const pageSize = 25;
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), sort });
    if (receivedAfter) params.set("receivedAfter", receivedAfter);
    if (receivedBefore) params.set("receivedBefore", receivedBefore);
    setMessage("Loading RDV requests…");
    fetch(`/__directory-admin/appointment-requests?${params}`, { headers: { Accept: "application/json" }, cache: "no-store", signal: controller.signal })
      .then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error || "Could not load RDV requests."); return body; })
      .then((body) => {
        setRequests(body.requests);
        setTotal(body.total);
        setSelectedId((current) => body.requests.some((request) => request.id === current) ? current : body.requests[0]?.id || "");
        setMessage(body.requests.length ? `${body.requests.length} request(s) loaded.` : "No RDV requests found.");
      })
      .catch((error) => { if (error.name !== "AbortError") { setRequests([]); setTotal(0); setMessage(error.message || "Could not load RDV requests."); } });
    return () => controller.abort();
  }, [page, sort, receivedAfter, receivedBefore]);
  const selected = requests.find((request) => request.id === selectedId);
  const phone = selected?.patient_phone_e164 || "";
  const phoneLink = /^\+?[0-9]{7,15}$/.test(phone) ? `tel:${phone}` : "";
  const practiceUrl = /^https?:\/\//i.test(selected?.practice_url || "") ? selected.practice_url : "";
  return <>
    <header className="crm-header"><h1>RDV</h1></header>
    <p className="crm-load-state" role="status">{message}</p>
    <div className="prospect-controls">
      <FilterPanel entity="RDV requests" activeCount={[receivedAfter, receivedBefore].filter(Boolean).length}>
        <label>Received after<input type="date" value={receivedAfter} onChange={(event) => { setReceivedAfter(event.target.value); setPage(1); }} /></label>
        <label>Received before<input type="date" value={receivedBefore} onChange={(event) => { setReceivedBefore(event.target.value); setPage(1); }} /></label>
      </FilterPanel>
      <SortingPanel entity="RDV requests" value={sort} options={sortOptions} onChange={(value) => { setSort(value); setPage(1); }} />
    </div>
    <section className="crm-workspace leads-workspace">
      <aside>
        <div className="crm-practice-list">{requests.map((request) => <button type="button" key={request.id} className={request.id === selectedId ? "active" : ""} onClick={() => setSelectedId(request.id)}><strong>{requestTitle(request)}</strong><span>{dateTime(request.submitted_at)}</span><em>{request.practice_name || "Practice not provided"}</em></button>)}</div>
        <div className="prospect-pagination"><span>{total ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}` : "No requests"}</span><div><SecondaryTextButton type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Previous</SecondaryTextButton><SecondaryTextButton type="button" disabled={page * pageSize >= total} onClick={() => setPage((current) => current + 1)}>Next</SecondaryTextButton></div></div>
      </aside>
      <section className="crm-detail lead-detail">{selected ? <>
        <h2>{requestTitle(selected)}</h2>
        <dl className="crm-detail-grid"><div className="crm-detail-field"><dt>Submitted</dt><dd>{dateTime(selected.submitted_at)}</dd></div></dl>
        <section className="lead-payload"><h3>Request details</h3><Fields entries={[["Patient phone", phone, phoneLink], ["Preferred date and time", dateTime(selected.preferred_datetime)], ["Requested services", selected.requested_services], ["Patient message", selected.patient_message]]} /></section>
        <section className="lead-payload"><h3>Practice</h3><Fields entries={[["Name", selected.practice_name], ["City", selected.practice_city], ["Specialty", selected.practice_specialty], ["Practice profile", selected.practice_url, practiceUrl]]} /></section>
      </> : <p>No request selected.</p>}</section>
    </section>
  </>;
}
