import { useRef, useState } from "react";
import * as XLSX from "xlsx";
import { PrimaryTextButton, SecondaryTextButton } from "./Buttons";

const ignored = "";

function readWorkbook(file) {
  return file.arrayBuffer().then((buffer) => {
    const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(firstSheet, {
      header: 1,
      defval: "",
      raw: false,
    });
    const [headers = [], ...data] = rows;
    const uniqueHeaders = headers.map((header, index) =>
      String(header || `Column ${index + 1}`).trim(),
    );
    return {
      headers: uniqueHeaders,
      rows: data
        .filter((row) => row.some((cell) => String(cell).trim()))
        .slice(0, 1000),
    };
  });
}

export default function ImportRecordsPanel({ kind, fields, onImport }) {
  const input = useRef(null);
  const [open, setOpen] = useState(false);
  const [fileState, setFileState] = useState(null);
  const [mapping, setMapping] = useState({});
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  function close() {
    setOpen(false);
    setFileState(null);
    setMapping({});
    setMessage("");
    if (input.current) input.current.value = "";
  }
  async function chooseFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setMessage("Reading file…");
    try {
      const next = await readWorkbook(file);
      if (!next.headers.length || !next.rows.length)
        throw new Error("The file needs a header row and at least one record.");
      const nextMapping = Object.fromEntries(
        next.headers.map((header) => {
          const normalized = header.toLowerCase().replace(/[^a-z0-9]/g, "");
          const match = fields.find((field) =>
            field.aliases.some((alias) => normalized === alias),
          );
          return [header, match?.key || ignored];
        }),
      );
      setFileState({ ...next, name: file.name });
      setMapping(nextMapping);
      setMessage(`${next.rows.length} record(s) ready to map.`);
    } catch (error) {
      setFileState(null);
      setMessage(error.message || "Could not read that file.");
    }
  }
  async function submit() {
    const mappedHeaders = Object.entries(mapping).filter(
      ([, destination]) => destination,
    );
    if (!mappedHeaders.length) {
      setMessage("Map at least one column before importing.");
      return;
    }
    setSubmitting(true);
    setMessage("Importing records…");
    try {
      const records = fileState.rows.map((row) =>
        Object.fromEntries(
          mappedHeaders.map(([header, destination]) => [
            destination,
            String(row[fileState.headers.indexOf(header)] ?? "").trim(),
          ]),
        ),
      );
      const result = await onImport(records);
      setMessage(result?.message || `${records.length} record(s) imported.`);
      if (result?.ok !== false) window.setTimeout(close, 900);
    } catch (error) {
      setMessage(error.message || "Could not import the records.");
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <>
      <PrimaryTextButton type="button" onClick={() => setOpen(true)}>
        Import {kind}
      </PrimaryTextButton>
      {open && (
        <div
          className="import-dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <section
            className="import-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-title"
          >
            <header>
              <div>
                <span className="crm-kicker">BULK IMPORT</span>
                <h2 id="import-title">Import {kind}</h2>
                <p>
                  Upload a CSV or Excel file, then match each source header to
                  the destination field.
                </p>
              </div>
              <SecondaryTextButton type="button" onClick={close}>
                Close
              </SecondaryTextButton>
            </header>
            <label className="import-file">
              Choose CSV or Excel file
              <input
                ref={input}
                type="file"
                accept=".csv,.xls,.xlsx,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={chooseFile}
              />
            </label>
            {fileState && (
              <>
                <p className="import-file-summary">
                  {fileState.name} · {fileState.rows.length} records (maximum
                  1,000 per import)
                </p>
                <div
                  className="import-mapping"
                  role="table"
                  aria-label="Column mapping"
                >
                  <div className="import-mapping-head" role="row">
                    <span role="columnheader">Your file header</span>
                    <span role="columnheader">Our field</span>
                  </div>
                  {fileState.headers.map((header) => (
                    <label
                      key={header}
                      className="import-mapping-row"
                      role="row"
                    >
                      <span role="cell">{header}</span>
                      <select
                        value={mapping[header] || ""}
                        onChange={(event) =>
                          setMapping((current) => ({
                            ...current,
                            [header]: event.target.value,
                          }))
                        }
                        aria-label={`Map ${header}`}
                      >
                        <option value="">Do not import</option>
                        {fields.map((field) => (
                          <option value={field.key} key={field.key}>
                            {field.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <div className="import-dialog-actions">
                  <SecondaryTextButton type="button" onClick={close}>
                    Cancel
                  </SecondaryTextButton>
                  <PrimaryTextButton
                    type="button"
                    disabled={submitting}
                    onClick={submit}
                  >
                    {submitting
                      ? "Importing…"
                      : `Import ${fileState.rows.length} records`}
                  </PrimaryTextButton>
                </div>
              </>
            )}
            {message && (
              <p className="import-message" role="status">
                {message}
              </p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
