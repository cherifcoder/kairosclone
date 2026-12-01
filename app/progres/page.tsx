"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/components/AuthProvider";
import Gate from "@/components/Gate";
import ProgressRing from "@/components/ProgressRing";
import type { PracticeSession } from "@/lib/types";

function ProgressContent() {
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [selected, setSelected] = useState<PracticeSession | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      const data = await apiFetch<{ sessions: PracticeSession[] }>("/api/sessions");
      setSessions(data.sessions);
    } finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, []);

  async function remove(id: string) {
    await apiFetch(`/api/sessions/${id}`, { method: "DELETE" });
    if (selected && String(selected.id ?? selected._id) === id) setSelected(null);
    await load();
  }

  const chart = sessions.slice(0, 10).reverse();
  const average = sessions.length ? Math.round(sessions.reduce((a, s) => a + s.score, 0) / sessions.length) : 0;
  const best = sessions.length ? Math.max(...sessions.map((s) => s.score)) : 0;

  return (
    <>
      <div className="page-head">
        <h1>Vos progrès</h1>
        <p>Comparez vos enregistrements de référence et suivez votre régularité, séance après séance.</p>
      </div>

      <div className="grid grid-3">
        <div className="card stat"><strong>{sessions.length}</strong><span>Séances enregistrées</span></div>
        <div className="card stat"><strong>{average || "—"}</strong><span>Score moyen</span></div>
        <div className="card stat"><strong>{best || "—"}</strong><span>Meilleur score</span></div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 18 }}>
        <div className="card">
          <div className="row spread"><h3 style={{ margin: 0 }}>Évolution</h3><span className="muted small">10 dernières séances</span></div>
          <svg className="chart" viewBox="0 0 400 180" preserveAspectRatio="none">
            {[25, 50, 75, 100].map((value) => (
              <line key={value} x1="0" y1={180 - value * 1.6} x2="400" y2={180 - value * 1.6} stroke="var(--border)" strokeWidth="1" />
            ))}
            {chart.map((session, index) => {
              const width = 400 / Math.max(chart.length, 1);
              return (
                <g key={String(session.id ?? session._id)}>
                  <rect className="bar-bg" x={index * width + 5} y={180 - 100 * 1.6} width={Math.max(width - 10, 4)} height={160} rx="5" />
                  <rect className="bar" x={index * width + 5} y={180 - session.score * 1.6} width={Math.max(width - 10, 4)} height={Math.max(session.score * 1.6, 2)} rx="5" />
                </g>
              );
            })}
          </svg>
          <div className="row center"><ProgressRing value={average} size={96} label="moyenne" /></div>
        </div>

        <div className="card">
          <h3>{selected ? "Séance sélectionnée" : "Dernière séance"}</h3>
          {(() => {
            const session = selected || sessions[0];
            if (!session) return <p className="muted">Enregistrez une séance pour voir le détail ici.</p>;
            return (
              <>
                <p className="muted small">{new Date(session.createdAt).toLocaleString("fr-FR")} · {session.title}</p>
                <div className="metrics">
                  <div className="metric"><strong>{session.score}</strong><span>score</span></div>
                  <div className="metric"><strong>{session.metrics.wordsPerMinute}</strong><span>mots/min</span></div>
                  <div className="metric"><strong>{session.metrics.fillers.length}</strong><span>hésitations</span></div>
                  <div className="metric"><strong>{session.metrics.pauseCount}</strong><span>pauses</span></div>
                </div>
                <h3>Transcription</h3>
                <p className="muted">{session.transcript || "Aucune transcription."}</p>
                <ul className="feedback-list">{session.feedback.map((item, i) => <li key={i}>{item}</li>)}</ul>
                {session.audioDataUrl && <audio controls src={session.audioDataUrl} style={{ width: "100%", marginTop: 12 }} />}
              </>
            );
          })()}
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h3>Historique</h3>
        {loading ? <p className="muted">Chargement…</p> : sessions.length === 0 ? <p className="muted">Aucune séance.</p> : (
          <div className="grid" style={{ marginTop: 12 }}>
            {sessions.map((session) => {
              const id = String(session.id ?? session._id);
              return (
                <div className="item" key={id}>
                  <button className="item-icon" style={{ background: "none", border: 0 }} onClick={() => setSelected(session)} title="Voir le détail">🎙️</button>
                  <div onClick={() => setSelected(session)} style={{ cursor: "pointer", flex: 1 }}>
                    <h3>{session.title}</h3>
                    <p className="small">{new Date(session.createdAt).toLocaleDateString("fr-FR")} · {session.metrics.wordCount} mots · {session.score}/100</p>
                  </div>
                  <button className="btn small ghost" onClick={() => remove(id)}>Supprimer</button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

export default function ProgresPage() {
  return <Gate><ProgressContent /></Gate>;
}
