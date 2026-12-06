import { useState } from "react";
import { PrimaryTextButton, SecondaryTextButton } from "./Buttons";

const writingTypes = [
  { id: "vsl", label: "Video sales letter", hint: "A persuasive script structured for video." },
  { id: "ad", label: "Ad copy", hint: "Scroll-stopping copy for your paid campaigns." },
  { id: "blog", label: "Blog post", hint: "A clear, useful article built around your topic." },
];

export default function CopywritingPanel() {
  const [type, setType] = useState("vsl");
  const [brief, setBrief] = useState("");
  const [audience, setAudience] = useState("");
  const [goal, setGoal] = useState("Generate leads");
  const [tone, setTone] = useState("Clear and confident");
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const [statusTone, setStatusTone] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  const currentType = writingTypes.find((item) => item.id === type);

  async function generate(event) {
    event.preventDefault();
    if (!brief.trim()) {
      setStatus("Add a short brief before generating your draft.");
      setStatusTone("error");
      return;
    }
    setStatus("");
    setStatusTone("");
    setIsGenerating(true);
    try {
      const response = await fetch("/__directory-admin/copywriting/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ type, brief, audience, goal, tone }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not generate a draft.");
      setDraft(result.content || "");
      setStatus("Your draft is ready to review and edit.");
      setStatusTone("success");
    } catch (error) {
      setStatus(error.message || "Could not generate a draft.");
      setStatusTone("error");
    } finally {
      setIsGenerating(false);
    }
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draft);
      setStatus("Draft copied to your clipboard.");
      setStatusTone("success");
    } catch {
      setStatus("Select and copy the draft manually.");
      setStatusTone("error");
    }
  }

  return (
    <section className="copywriting-panel" aria-labelledby="copywriting-title">
      <header className="copywriting-heading">
        <span className="crm-kicker">AI WRITING ASSISTANT</span>
        <h1 id="copywriting-title">Copywriting</h1>
        <p>Create an editable first draft for a video sales letter, ad, or blog post.</p>
      </header>

      <div className="copywriting-grid">
        <form className="copywriting-form" onSubmit={generate}>
          <fieldset>
            <legend>What would you like to write?</legend>
            <div className="copywriting-type-picker">
              {writingTypes.map((item) => (
                <SecondaryTextButton
                  key={item.id}
                  className={type === item.id ? "is-selected" : ""}
                  aria-pressed={type === item.id}
                  onClick={() => setType(item.id)}
                >
                  {item.label}
                </SecondaryTextButton>
              ))}
            </div>
            <p className="copywriting-type-hint">{currentType.hint}</p>
          </fieldset>

          <label>
            Brief
            <textarea
              value={brief}
              onChange={(event) => setBrief(event.target.value)}
              placeholder="What are you offering, what makes it valuable, and what should the reader do next?"
              required
            />
          </label>
          <label>
            Audience <span>Optional</span>
            <input value={audience} onChange={(event) => setAudience(event.target.value)} placeholder="For example: practice owners in Morocco" />
          </label>
          <div className="copywriting-options">
            <label>
              Goal
              <select value={goal} onChange={(event) => setGoal(event.target.value)}>
                <option>Generate leads</option>
                <option>Book demos</option>
                <option>Build awareness</option>
                <option>Educate readers</option>
              </select>
            </label>
            <label>
              Tone
              <select value={tone} onChange={(event) => setTone(event.target.value)}>
                <option>Clear and confident</option>
                <option>Warm and conversational</option>
                <option>Direct and energetic</option>
                <option>Professional and informative</option>
              </select>
            </label>
          </div>
          <PrimaryTextButton type="submit" disabled={isGenerating}>
            {isGenerating ? "Generating…" : "Generate draft"}
          </PrimaryTextButton>
          {status && <p className={`copywriting-status ${statusTone === "success" ? "is-success" : ""}`} role="status">{status}</p>}
        </form>

        <section className="copywriting-draft" aria-labelledby="copywriting-draft-title">
          <div>
            <span className="crm-kicker">GENERATED DRAFT</span>
            <h2 id="copywriting-draft-title">Ready for your edits</h2>
          </div>
          {draft ? (
            <>
              <textarea aria-label="Generated draft" value={draft} onChange={(event) => setDraft(event.target.value)} />
              <SecondaryTextButton type="button" onClick={copyDraft}>Copy draft</SecondaryTextButton>
            </>
          ) : (
            <p className="copywriting-empty">Your generated draft will appear here. You can edit it before using it anywhere else.</p>
          )}
        </section>
      </div>
    </section>
  );
}
