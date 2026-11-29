import { useState } from "react";
import { PrimaryTextButton, SecondaryTextButton } from "./components/Buttons";
import DirectoryAdminPage from "./pages/DirectoryAdminPage";

const workstreams = [
  ["01", "Sources", "Définir les zones, spécialités et fichiers d’entrée."],
  ["02", "Collecte", "Lancer une collecte conforme depuis une source approuvée."],
  ["03", "Qualification", "Contrôler, dédupliquer et enrichir les fiches."],
  ["04", "Suivi", "Déclencher les relances après validation humaine."],
];

function ScrapingWorkspace() {
  const [notice, setNotice] = useState("");
  return <main className="operations-workspace">
    <section className="operations-intro">
      <div><span className="kicker">PARTIE 4 · PRÉPARATION</span><h1>Collecte et suivi</h1><p>Préparez les flux de collecte, les règles de qualification et les séquences de suivi. Les connexions aux sources et aux workflows seront branchées ici.</p></div>
      <PrimaryTextButton onClick={() => setNotice("La configuration des connecteurs sera ajoutée avec le premier workflow de collecte.")}>Configurer les connecteurs</PrimaryTextButton>
    </section>
    {notice && <p className="operations-notice" role="status">{notice}</p>}
    <section className="operations-grid" aria-label="Étapes du workflow de collecte">
      {workstreams.map(([number, title, description]) => <article key={number}><span>{number}</span><h2>{title}</h2><p>{description}</p><small>À configurer</small></article>)}
    </section>
    <section className="operations-panel">
      <div><span className="kicker">PROCHAINES CONNEXIONS</span><h2>Un espace prêt pour les workflows</h2><p>Ce module est volontairement sans déclencheur de scraping ni envoi de relance tant que les sources, autorisations, critères et destinations ne sont pas définis.</p></div>
      <SecondaryTextButton onClick={() => setNotice("Aucun workflow n’est encore enregistré.")}>Voir les workflows</SecondaryTextButton>
    </section>
  </main>;
}

export default function App() {
  const [section, setSection] = useState("profiles");
  return <><header className="operations-header"><a className="operations-brand" href="/" onClick={(event) => { event.preventDefault(); setSection("profiles"); }}><span>+</span>CliniqPro <small>Opérations</small></a><nav aria-label="Navigation principale"><button type="button" className={section === "profiles" ? "active" : ""} onClick={() => setSection("profiles")}>Profils</button><button type="button" className={section === "scraping" ? "active" : ""} onClick={() => setSection("scraping")}>Collecte & suivi</button></nav></header>{section === "profiles" ? <DirectoryAdminPage /> : <ScrapingWorkspace />}</>;
}
