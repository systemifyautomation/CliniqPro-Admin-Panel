import { useEffect, useState } from "react";
import { PrimaryTextButton, SecondaryTextButton } from "./components/Buttons";
import LoadingIndicator from "./components/LoadingIndicator";
import Workspace from "./Workspace";
const LAST_EMAIL_COOKIE = "scrapingma_last_email";
const AUTH_EMAIL_SENDER = "verification@mail.cliniqpro.ma";
const SIGN_IN_EMAIL_SUBJECT = "Your secure sign-in link to Scraping.ma";
const SIGN_UP_EMAIL_SUBJECT = "Confirm your Scraping.ma account";
const AUTH_SYNC_KEY = "scrapingma_auth_sync";
function lastEmail() { const entry = document.cookie.split(";").map((item) => item.trim()).find((item) => item.startsWith(`${LAST_EMAIL_COOKIE}=`)); if (!entry)
    return ""; try {
    return decodeURIComponent(entry.slice(LAST_EMAIL_COOKIE.length + 1));
}
catch {
    return "";
} }
function rememberEmail(value) { const email = value.trim().toLowerCase(); if (!email)
    return; document.cookie = `${LAST_EMAIL_COOKIE}=${encodeURIComponent(email)}; Max-Age=15552000; Path=/; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`; }
function replaceRoute(path) { if (window.location.pathname !== path)
    window.history.replaceState(null, "", path); }
function workspacePath(path) { return /^\/(prospects|leads)\/[^/]+\/?$/.test(path) || ["/prospects", "/leads", "/rdv", "/clients", "/scrapes", "/scripts", "/copywriting", "/routes", "/email-templates", "/whatsapp-templates", "/settings"].includes(path) ? path : "/prospects"; }
function forwardMagicLinkQuery() { const url = new URL(window.location.href); const tokenHash = url.searchParams.get("token_hash"); if (!tokenHash)
    return false; const callback = new URL("/__directory-admin/auth/confirm", url.origin); callback.searchParams.set("token_hash", tokenHash); callback.searchParams.set("type", url.searchParams.get("type") || "email"); window.location.replace(callback); return true; }
function consumeSignInSignal() { const url = new URL(window.location.href); if (url.searchParams.get("signed_in") !== "1")
    return false; url.searchParams.delete("signed_in"); window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`); return true; }
function notifyOtherTabs() { try {
    localStorage.setItem(AUTH_SYNC_KEY, String(Date.now()));
}
catch { } }
function gmailSearchUrl(isSignUp) { const date = new Date(); const afterDate = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("/"); const subject = isSignUp ? SIGN_UP_EMAIL_SUBJECT : SIGN_IN_EMAIL_SUBJECT; const query = `from:${AUTH_EMAIL_SENDER} subject:"${subject}" after:${afterDate}`; return `https://mail.google.com/mail/u/0/#search/${encodeURIComponent(query)}`; }
function ExternalLinkIcon() { return <svg className="external-link-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M14 3h7v7"/><path d="m10 14 11-11"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/></svg>; }
async function authRequest(path, options) { const response = await fetch(`/__directory-admin/auth/${path}`, { ...options, headers: { "Content-Type": "application/json" } }); const body = await response.json(); if (!response.ok) {
    const error = new Error(body.error || "Something went wrong.");
    error.retryAfter = body.retryAfter;
    throw error;
} return body; }
async function workspaceRequest() { const response = await fetch("/__directory-admin/teams", { headers: { Accept: "application/json" }, cache: "no-store" }); const body = await response.json(); if (!response.ok) throw new Error(body.error || "Your account is not connected to a workspace."); return body; }
async function sessionFromSupabaseHash() { const params = new URLSearchParams(window.location.hash.slice(1)); const accessToken = params.get("access_token"); const refreshToken = params.get("refresh_token"); if (!accessToken || !refreshToken)
    return null; const result = await authRequest("exchange", { method: "POST", body: JSON.stringify({ access_token: accessToken, refresh_token: refreshToken }) }); window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`); return result; }
function AuthScreen({ callbackError = "" }) { const [email, setEmail] = useState(() => lastEmail()); const [isSignUp, setIsSignUp] = useState(false); const [notice, setNotice] = useState(callbackError); const [noticeKind, setNoticeKind] = useState(callbackError ? "error" : ""); const [submitting, setSubmitting] = useState(false); const [remaining, setRemaining] = useState(0); const [emailSent, setEmailSent] = useState(false); useEffect(() => { if (!remaining)
    return undefined; const timer = window.setTimeout(() => setRemaining((seconds) => Math.max(0, seconds - 1)), 1000); return () => window.clearTimeout(timer); }, [remaining]); async function submit(event) { event.preventDefault(); if (remaining)
    return; rememberEmail(email); setSubmitting(true); setEmailSent(false); setNotice(""); setNoticeKind(""); try {
    const result = await authRequest("magic-link", { method: "POST", body: JSON.stringify({ email, intent: isSignUp ? "sign_up" : "sign_in" }) });
    setRemaining(result.retryAfter || 20);
    setEmailSent(true);
    setNoticeKind("success");
    setNotice("Check your inbox for a secure sign-in link. It may take a moment to arrive.");
}
catch (error) {
    if (error.retryAfter)
        setRemaining(error.retryAfter);
    setNoticeKind("error");
    setNotice(error.message);
}
finally {
    setSubmitting(false);
} } const disabled = submitting || remaining > 0; const buttonLabel = submitting ? "Sending link…" : remaining ? `Resend available in ${remaining}s` : isSignUp ? "Email me a sign-up link" : "Email me a sign-in link"; return <main className="auth-page"><section className="auth-card"><div><span className="crm-kicker">scrapingma · OPERATIONS</span><h1>{isSignUp ? "Create your account" : "Welcome back"}</h1><p>{isSignUp ? "Enter your email and we’ll send you a secure sign-up link." : "Enter your email and we’ll send you a secure sign-in link."}</p></div><form onSubmit={submit}>{emailSent && <a className="auth-gmail-button" href={gmailSearchUrl(isSignUp)} target="_blank" rel="noreferrer"><img className="gmail-button-icon" src="/assets/icons/gmail.svg" alt=""/><span>Gmail</span><ExternalLinkIcon /></a>}<label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={disabled} required/></label>{notice && <p className={`auth-notice auth-notice-${noticeKind}`} role={noticeKind === "error" ? "alert" : "status"}>{notice}</p>}<PrimaryTextButton type="submit" disabled={disabled}>{buttonLabel}</PrimaryTextButton><SecondaryTextButton type="button" disabled={disabled} onClick={() => { setIsSignUp((current) => !current); setEmailSent(false); setNotice(""); setNoticeKind(""); }}>{isSignUp ? "Already have an account? Sign in" : "Create an account"}</SecondaryTextButton></form></section></main>; }
function WorkspaceAccessScreen({ message, onSignOut }) {
    return <main className="auth-page"><section className="auth-card"><div><span className="crm-kicker">WORKSPACE ACCESS</span><h1>You need a team to continue</h1><p>{message}</p><p>Ask a workspace owner to invite this email address. If you are setting up a new workspace, create a new account instead.</p></div><SecondaryTextButton type="button" onClick={onSignOut}>Sign out</SecondaryTextButton></section></main>;
}
export default function AuthApp() {
    const [state, setState] = useState({ loading: true, user: null, workspaceError: "", callbackError: "" });
    const loadSession = async (exchanged = null) => {
        const result = exchanged || await authRequest("session");
        if (!result.user) return { loading: false, user: null, workspaceError: "" };
        try { await workspaceRequest(); return { loading: false, user: result.user, workspaceError: "" }; }
        catch (error) { return { loading: false, user: result.user, workspaceError: error.message || "Your account is not connected to a workspace." }; }
    };
    useEffect(() => { let active = true; if (forwardMagicLinkQuery()) return () => { active = false; }; (async () => { try { const exchanged = await sessionFromSupabaseHash(); const next = await loadSession(exchanged); if (next.user && (exchanged || consumeSignInSignal())) notifyOtherTabs(); if (active) setState({ ...next, callbackError: "" }); } catch (error) { if (active) setState({ loading: false, user: null, workspaceError: "", callbackError: error instanceof Error ? error.message : "We could not complete that sign-in link. Please request a new one." }); } })(); return () => { active = false; }; }, []);
    useEffect(() => { const refreshSession = async () => { try { setState(await loadSession()); } catch { /* The current view already has the latest known session. */ } }; const handleStorage = (event) => { if (event.key === AUTH_SYNC_KEY && event.newValue) refreshSession(); }; window.addEventListener("storage", handleStorage); return () => window.removeEventListener("storage", handleStorage); }, []);
    const signOut = async () => { await authRequest("sign-out", { method: "POST" }); setState({ loading: false, user: null, workspaceError: "", callbackError: "" }); };
    useEffect(() => { if (!state.loading) replaceRoute(state.user ? workspacePath(window.location.pathname) : "/login"); }, [state.loading, state.user]);
    if (state.loading) return <main className="auth-page"><LoadingIndicator label="Checking your session…"/></main>;
    if (!state.user) return <AuthScreen callbackError={state.callbackError}/>;
    if (state.workspaceError) return <WorkspaceAccessScreen message={state.workspaceError} onSignOut={signOut}/>;
    return <Workspace user={state.user} onSignOut={signOut}/>;
}
