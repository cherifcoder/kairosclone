"use client";

import Link from "next/link";
import { useAuth } from "./AuthProvider";

export default function Gate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="card"><p className="muted">Chargement…</p></div>;
  if (!user) {
    return (
      <div className="card center">
        <div className="empty-icon">🔒</div>
        <h2>Connectez-vous pour continuer</h2>
        <p className="muted">Vos séances, vos progrès et vos conversations sont enregistrés dans votre compte.</p>
        <div className="row gap">
          <Link className="btn primary" href="/login">Se connecter</Link>
          <Link className="btn ghost" href="/register">Créer un compte</Link>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
