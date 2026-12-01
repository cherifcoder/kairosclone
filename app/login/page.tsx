"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const problem = await login(email, password);
    setBusy(false);
    if (problem) setError(problem);
    else router.push("/");
  }

  return (
    <div className="card" style={{ maxWidth: 460, margin: "30px auto" }}>
      <h1>Bon retour 👋</h1>
      <p className="muted">Reprenez votre entraînement à l&apos;oral là où vous vous êtes arrêté.</p>
      <form onSubmit={submit}>
        <label className="field">
          <span>E-mail</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" />
        </label>
        <label className="field">
          <span>Mot de passe</span>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8 caractères minimum" />
        </label>
        {error && <p className="notice error">{error}</p>}
        <button className="btn primary full" disabled={busy}>{busy ? "Connexion…" : "Se connecter"}</button>
      </form>
      <p className="muted small center" style={{ marginTop: 16 }}>
        Pas encore de compte ? <Link href="/register" style={{ color: "var(--accent-2)" }}>Inscrivez-vous</Link>
      </p>
    </div>
  );
}
