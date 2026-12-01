"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, useAuth } from "@/components/AuthProvider";
import Gate from "@/components/Gate";
import { catalog } from "@/lib/seed";
import type { PublicUser } from "@/lib/types";

function ProfileContent() {
  const router = useRouter();
  const { user, refresh, logout } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [level, setLevel] = useState(user?.level || "débutant");
  const [topics, setTopics] = useState<string[]>(user?.topics || []);
  const [audioRetention, setAudioRetention] = useState(Boolean(user?.audioRetention));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  function toggleTopic(id: string) {
    setTopics((current) => current.includes(id) ? current.filter((t) => t !== id) : [...current, id].slice(0, 8));
  }

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const data = await apiFetch<{ user: PublicUser }>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ name, level, topics, audioRetention }),
      });
      if (data.user) await refresh();
      setMessage("Profil mis à jour.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Échec de la mise à jour.");
    } finally { setBusy(false); }
  }

  async function removeAccount() {
    if (!window.confirm("Supprimer définitivement votre compte et toutes vos séances ?")) return;
    setBusy(true);
    try {
      await apiFetch("/api/profile", { method: "DELETE" });
      await logout();
      router.push("/");
    } finally { setBusy(false); }
  }

  return (
    <>
      <div className="page-head"><h1>Mon profil</h1><p>Gérez vos préférences d&apos;entraînement et vos données personnelles.</p></div>
      <div className="grid grid-2">
        <div className="card">
          <h3>Informations</h3>
          <p className="muted small">Compte créé le {new Date(user.createdAt).toLocaleDateString("fr-FR")}</p>
          <label className="field"><span>Nom affiché</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="field"><span>Adresse e-mail</span><input value={user.email} disabled /></label>
          <div className="field">
            <span>Niveau</span>
            <div className="chips">
              {["débutant", "intermédiaire", "avancé"].map((item) => (
                <button key={item} className={`chip ${level === item ? "selected" : ""}`} onClick={() => setLevel(item as typeof level)}>{item}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>Centres d&apos;intérêt</span>
            <div className="chips">
              {catalog.themes.slice(0, 16).map((theme) => (
                <button key={theme.id} className={`chip ${topics.includes(theme.id) ? "selected" : ""}`} onClick={() => toggleTopic(theme.id)}>{theme.title}</button>
              ))}
            </div>
          </div>
          <label className="row gap" style={{ marginBottom: 16 }}>
            <input type="checkbox" checked={audioRetention} onChange={(e) => setAudioRetention(e.target.checked)} />
            <span>Conserver mes enregistrements audio dans mon compte</span>
          </label>
          {message && <p className="notice ok">{message}</p>}
          <button className="btn primary full" disabled={busy} onClick={save}>{busy ? "Enregistrement…" : "Enregistrer les modifications"}</button>
        </div>

        <div className="grid">
          <div className="card">
            <h3>Statistiques</h3>
            <div className="metrics">
              <div className="metric"><strong>{user.streak}</strong><span>jours de série</span></div>
              <div className="metric"><strong>{topics.length}</strong><span>thèmes suivis</span></div>
            </div>
            <p className="muted small">Les analyses sont indicatives et ne posent aucun diagnostic.</p>
          </div>
          <div className="card">
            <h3>Données & compte</h3>
            <p className="muted">Vous pouvez supprimer votre compte et toutes les données associées (séances, conversations, audio).</p>
            <button className="btn danger full" disabled={busy} onClick={removeAccount}>Supprimer mon compte</button>
            <button className="btn ghost full" style={{ marginTop: 10 }} onClick={() => void logout()}>Se déconnecter</button>
          </div>
        </div>
      </div>
    </>
  );
}

export default function ProfilPage() {
  return <Gate><ProfileContent /></Gate>;
}
