"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { catalog } from "@/lib/seed";

const levels = ["débutant", "intermédiaire", "avancé"];

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [level, setLevel] = useState("débutant");
  const [topics, setTopics] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function toggleTopic(id: string) {
    setTopics((current) => current.includes(id) ? current.filter((t) => t !== id) : [...current, id].slice(0, 8));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const problem = await register({ name, email, password, level, topics });
    setBusy(false);
    if (problem) setError(problem);
    else router.push("/");
  }

  return (
    <div className="card" style={{ maxWidth: 640, margin: "30px auto" }}>
      <h1>Créez votre compte</h1>
      <p className="muted">Quelques informations pour personnaliser vos exercices.</p>
      <form onSubmit={submit}>
        <label className="field"><span>Nom</span><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Votre prénom" /></label>
        <label className="field"><span>E-mail</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" /></label>
        <label className="field"><span>Mot de passe</span><input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8 caractères minimum" /></label>

        <div className="field">
          <span>Votre niveau</span>
          <div className="chips">
            {levels.map((item) => (
              <button type="button" key={item} className={`chip ${level === item ? "selected" : ""}`} onClick={() => setLevel(item)}>{item}</button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Vos centres d&apos;intérêt (jusqu&apos;à 8)</span>
          <div className="chips">
            {catalog.themes.slice(0, 16).map((theme) => (
              <button type="button" key={theme.id} className={`chip ${topics.includes(theme.id) ? "selected" : ""}`} onClick={() => toggleTopic(theme.id)}>{theme.title}</button>
            ))}
          </div>
        </div>

        {error && <p className="notice error">{error}</p>}
        <button className="btn primary full" disabled={busy}>{busy ? "Création…" : "Créer mon compte"}</button>
      </form>
      <p className="muted small center" style={{ marginTop: 16 }}>
        Déjà inscrit ? <Link href="/login" style={{ color: "var(--accent-2)" }}>Se connecter</Link>
      </p>
    </div>
  );
}
