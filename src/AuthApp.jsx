import { useEffect, useState } from "react";
import { PrimaryTextButton, SecondaryTextButton } from "./components/Buttons";
import { Workspace } from "./App";

async function authRequest(path, options) {
  const response = await fetch(`/__directory-admin/auth/${path}`, { ...options, headers: { "Content-Type": "application/json" } });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Une erreur est survenue.");
  return body;
}

function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState("sign-in"); const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [notice, setNotice] = useState(""); const [submitting, setSubmitting] = useState(false);
  async function submit(event) { event.preventDefault(); setSubmitting(true); setNotice(""); try { const result = await authRequest(mode, { method: "POST", body: JSON.stringify({ email, password }) }); if (result.requiresConfirmation) setNotice("Vérifiez votre e-mail pour confirmer votre compte, puis connectez-vous."); else onAuthenticated(result.user); } catch (error) { setNotice(error.message); } finally { setSubmitting(false); } }
  return <main className="auth-page"><section className="auth-card"><div><span className="crm-kicker">CLINIQPRO · OPERATIONS</span><h1>{mode === "sign-in" ? "Bienvenue" : "Créer votre espace"}</h1><p>{mode === "sign-in" ? "Connectez-vous à votre espace de travail sécurisé." : "Votre compte vous donne accès à votre espace CliniqPro."}</p></div><form onSubmit={submit}><label>Adresse e-mail<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label>Mot de passe<input type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} minLength="12" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>{notice && <p className="auth-notice" role="status">{notice}</p>}<PrimaryTextButton type="submit" disabled={submitting}>{submitting ? "Veuillez patienter…" : mode === "sign-in" ? "Se connecter" : "Créer mon compte"}</PrimaryTextButton></form><SecondaryTextButton onClick={() => { setMode(mode === "sign-in" ? "sign-up" : "sign-in"); setNotice(""); }}>{mode === "sign-in" ? "Créer un compte" : "J’ai déjà un compte"}</SecondaryTextButton></section></main>;
}

export default function AuthApp() {
  const [state, setState] = useState({ loading: true, user: null });
  useEffect(() => { authRequest("session").then((result) => setState({ loading: false, user: result.user })).catch(() => setState({ loading: false, user: null })); }, []);
  if (state.loading) return <main className="auth-page"><p>Vérification de la session…</p></main>;
  if (!state.user) return <AuthScreen onAuthenticated={(user) => setState({ loading: false, user })} />;
  return <Workspace user={state.user} onSignOut={async () => { await authRequest("sign-out", { method: "POST" }); setState({ loading: false, user: null }); }} />;
}
