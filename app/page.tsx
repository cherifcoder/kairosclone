"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth, apiFetch } from "@/components/AuthProvider";
import ProgressRing from "@/components/ProgressRing";
import { catalog } from "@/lib/seed";
import type { Catalog, PracticeSession } from "@/lib/types";

export default function HomePage() {
  const { user, loading } = useAuth();
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [remoteCatalog, setRemoteCatalog] = useState<Catalog>(catalog);

  useEffect(() => {
    void apiFetch<Catalog>("/api/catalog").then(setRemoteCatalog).catch(() => undefined);
    if (user) void apiFetch<{ sessions: PracticeSession[] }>("/api/sessions").then((d) => setSessions(d.sessions)).catch(() => undefined);
  }, [user]);

  if (loading) return <div className="card"><p className="muted">Chargement…</p></div>;

  const average = sessions.length ? Math.round(sessions.reduce((a, s) => a + s.score, 0) / sessions.length) : 0;
  const totalMinutes = Math.round(sessions.reduce((a, s) => a + s.metrics.durationMs, 0) / 60000);
  const today = new Date().toISOString().slice(0, 10);
  const todayCount = sessions.filter((s) => s.createdAt.slice(0, 10) === today).length;
  const suggestion = remoteCatalog.exercises[new Date().getDate() % remoteCatalog.exercises.length];

  if (!user) {
    return (
      <>
        <section className="hero">
          <div>
            <span className="pill">🎙️ Entraînement à l&apos;oral · agents IA gratuits</span>
            <h1>Parlez mieux, un essai à la fois.</h1>
            <p>Enregistrez votre voix, recevez un retour immédiat et conversation avec un interlocuteur virtuel adapté à votre objectif : entretien, débat, réunion ou simple échange.</p>
            <div className="row gap wrap" style={{ marginTop: 22 }}>
              <Link className="btn primary" href="/register">Commencer gratuitement</Link>
              <Link className="btn ghost" href="/login">J&apos;ai déjà un compte</Link>
            </div>
          </div>
          <div className="hero-visual"><ProgressRing value={72} size={190} label="aisance" /></div>
        </section>

        <div className="grid grid-3" style={{ marginTop: 24 }}>
          <div className="card"><div className="item-icon">🎧</div><h3>Parle, écoute, réessaie</h3><p className="muted">Transcription, débit, pauses et mots de remplissage mesurés sur votre appareil.</p></div>
          <div className="card"><div className="item-icon">🤖</div><h3>Conversation IA</h3><p className="muted">Neuf scènes, discussion libre et plusieurs IA gratuites en ligne, sans abonnement.</p></div>
          <div className="card"><div className="item-icon">🗓️</div><h3>Programmes guidés</h3><p className="muted">Confiance, entretien, répartie, diction : des séances courtes et progressives.</p></div>
        </div>
        <p className="muted small center" style={{ marginTop: 26 }}>Une connexion Internet est nécessaire pour synchroniser vos données et lancer les analyses.</p>
      </>
    );
  }

  return (
    <>
      <div className="page-head spread row wrap">
        <div>
          <h1>Bonjour {user.name} 👋</h1>
          <p>Objectif du jour : {todayCount > 0 ? "atteint, bravo !" : "une séance de 3 minutes."}</p>
        </div>
        <span className="pill green">🔥 {user.streak} jour{user.streak > 1 ? "s" : ""} de suite</span>
      </div>

      <section className="grid grid-4">
        <div className="card stat"><strong>{sessions.length}</strong><span>Séances</span></div>
        <div className="card stat"><strong>{totalMinutes} min</strong><span>Temps de parole</span></div>
        <div className="card stat"><strong>{average || "—"}</strong><span>Score moyen</span></div>
        <div className="card stat"><strong>{remoteCatalog.themes.length}</strong><span>Familles de thèmes</span></div>
      </section>

      <section className="grid grid-2" style={{ marginTop: 18 }}>
        <div className="card">
          <h3>Votre séance du jour</h3>
          <p className="muted">{suggestion.instruction}</p>
          <div className="item" style={{ marginTop: 12 }}>
            <span className="item-icon">{suggestion.icon}</span>
            <div><h3>{suggestion.title}</h3><p>{suggestion.prompt.slice(0, 130)}…</p></div>
          </div>
          <Link className="btn primary full" style={{ marginTop: 14 }} href={`/entrainement?exercise=${suggestion.id}`}>Lancer l&apos;exercice</Link>
        </div>
        <div className="card">
          <h3>Accès rapide</h3>
          <div className="grid grid-2" style={{ marginTop: 12 }}>
            <Link className="item" href="/entrainement"><span className="item-icon">🎙️</span><div><h3>Entraînement</h3><p>Enregistrer un essai</p></div></Link>
            <Link className="item" href="/conversation"><span className="item-icon">💬</span><div><h3>Conversation</h3><p>Parler avec un agent</p></div></Link>
            <Link className="item" href="/programmes"><span className="item-icon">🗓️</span><div><h3>Programme</h3><p>Suivre un plan</p></div></Link>
            <Link className="item" href="/progres"><span className="item-icon">📈</span><div><h3>Progrès</h3><p>Comparer ses essais</p></div></Link>
          </div>
        </div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="row spread"><h3>Dernières séances</h3><Link className="muted small" href="/progres">Tout voir →</Link></div>
        {sessions.length === 0 ? (
          <p className="muted">Aucune séance pour le moment. Votre premier enregistrement apparaîtra ici.</p>
        ) : (
          <div className="grid" style={{ marginTop: 12 }}>
            {sessions.slice(0, 4).map((session) => (
              <div className="item" key={String(session.id ?? session._id)}>
                <span className="item-icon">🎙️</span>
                <div><h3>{session.title}</h3><p>{session.metrics.wordCount} mots · {session.metrics.wordsPerMinute} mots/min · {new Date(session.createdAt).toLocaleDateString("fr-FR")}</p></div>
                <div className="right"><strong>{session.score}/100</strong><p className="small">score</p></div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
