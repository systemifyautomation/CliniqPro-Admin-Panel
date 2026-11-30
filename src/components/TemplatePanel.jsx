import { useState } from "react";
import { PrimaryTextButton, SecondaryTextButton } from "./Buttons";

const defaultText = "Hello {{name}}, we would like to introduce you to Scraping.ma.";
const defaultHtml = "<h1>Hello {{name}},</h1>\n<p>We would like to introduce you to <strong>Scraping.ma</strong>.</p>";

export default function TemplatePanel({ section }) {
  const isEmail = section === "email";
  const [isArabic, setIsArabic] = useState(false);
  const [isHtml, setIsHtml] = useState(false);
  const [content, setContent] = useState(defaultText);
  const [showPreview, setShowPreview] = useState(false);
  const direction = isArabic ? "rtl" : "ltr";

  function setFormat(nextIsHtml) {
    setIsHtml(nextIsHtml);
    setContent(nextIsHtml ? defaultHtml : defaultText);
    setShowPreview(false);
  }

  return <section className="workspace-panel template-panel">
    <span className="crm-kicker">OUTREACH</span>
    <h1>{isEmail ? "Email templates" : "WhatsApp templates"}</h1>
    <p>Create reusable outreach content. Sending stays disabled until consent and delivery rules are approved.</p>
    <div className="template-options">
      <label className="template-toggle"><input type="checkbox" checked={isArabic} onChange={(event) => setIsArabic(event.target.checked)} /> Write in Arabic</label>
      {isEmail && <label className="template-toggle"><input type="checkbox" checked={isHtml} onChange={(event) => setFormat(event.target.checked)} /> Use HTML</label>}
    </div>
    <label className="template-editor-label">{isHtml ? "HTML email" : "Message"}
      <textarea value={content} onChange={(event) => setContent(event.target.value)} rows="10" dir={direction} lang={isArabic ? "ar" : undefined} placeholder={isArabic ? "اكتب رسالتك هنا" : isHtml ? "<p>Write your email HTML here</p>" : "Write your message here"} spellCheck={!isHtml} />
    </label>
    {isHtml && <p className="template-helper">HTML is rendered only inside the preview.</p>}
    <div className="template-actions">
      {isEmail && <SecondaryTextButton type="button" onClick={() => setShowPreview((current) => !current)} aria-expanded={showPreview}>{showPreview ? "Hide preview" : "Preview email"}</SecondaryTextButton>}
      <PrimaryTextButton disabled>Save template</PrimaryTextButton>
    </div>
    {isEmail && showPreview && <section className="template-preview" dir={direction} lang={isArabic ? "ar" : undefined}><span className="crm-kicker">EMAIL PREVIEW</span><div className="template-preview-body">{isHtml ? <iframe title="Email template preview" sandbox="" srcDoc={content} /> : <p>{content}</p>}</div></section>}
  </section>;
}
