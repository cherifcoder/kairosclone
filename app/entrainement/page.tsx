"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Gate from "@/components/Gate";
import { apiFetch } from "@/components/AuthProvider";
import VoiceRecorder, { type RecordingResult } from "@/components/VoiceRecorder";
import ProgressRing from "@/components/ProgressRing";
import { catalog } from "@/lib/seed";
import { analyzePractice } from "@/lib/ai/feedback";
import type { Catalog, PracticeSession } from "@/lib/types";

function Practice() {
  const params = useSearchParams();
  const [data, setData] = useState<Catalog>(catalog);
  const [exerciseId, setExerciseId] = useState(params.get("exercise") || "libre-1");
  const [themeId, setThemeId] = useState("");
  const [goal, setGoal] = useState("");
  const [result, setResult] = useState<RecordingResult | null>(null);
  const [analysis, setAnalysis] = useState<ReturnType<typeof analyzePractice> | null>(null);
  const [saved, setSaved] = useState<PracticeSession | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void apiFetch<Catalog>("/api/catalog").then(setData).catch(() => undefined);
    const storedTheme = typeof window !== "undefined" ? sessionStorage.getItem("kairos-theme") : null;
    if (storedTheme) {
      setThemeId(storedTheme);
      sessionStorage.removeItem("kairos-theme");
    }
  }, []);

  useEffect(() => {
    const fromUrl = params.get("exercise");
    if (fromUrl) setExerciseId(fromUrl);
  }, [params]);

  const exercise = data.exercises.find((e) => e.id === exerciseId);
  const theme = data.themes.find((t) => t.id === themeId);
  const prompt = theme ? theme.prompts[0] : exercise?.prompt || "Parlez librement pendant une à trois minutes sur le sujet de votre choix.";

  async function handleResult(recording: RecordingResult) {
    setResult(recording);
    setSaved(null);
    setBusy(true);
    try {
      const remote = await apiFetch<ReturnType<typeof analyzePractice>>("/api/ai/feedback", {
        method: "POST",
        body: JSON.stringify({
          transcript: recording.transcript,
          durationMs: recording.durationMs,
          goal,
          segments: recording.segments,
          averageVolume: recording.averageVolume,
          averagePitch: recording.averagePitch,
        }),
      });
      setAnalysis(remote);
    } catch {
      setAnalysis(analyzePractice({
        transcript: recording.transcript,
        durationMs: recording.durationMs,
        goal,
        segments: recording.segments,
        averageVolume: recording.averageVolume,
        averagePitch: recording.averagePitch,
      }));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!result || !analysis) return;
    setBusy(true);
    try {
      const response = await apiFetch<{ session: PracticeSession }>("/api/sessions", {
        method: "POST",
        body: JSON.stringify({
          title: theme ? `Thème : ${theme.title}` : exercise?.title || "Séance libre",
          mode: exercise?.kind || "libre",
          topicId: theme?.id,
          transcript: result.transcript,
          durationMs: result.durationMs,
          segments: result.segments,
          averageVolume: result.averageVolume,
          averagePitch: result.averagePitch,
          goal,
          audioDataUrl: result.audioDataUrl,
        }),
      });
      setSaved(response.session);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Entraînement vocal</h1>
        <p>Choisissez un sujet, parlez à voix haute, puis découvrez votre anneau de parole et vos indicateurs.</p>
      </div>

      <div className="grid grid-2">
        <div className="grid">
          <div className="card">
            <h3>1. Choisissez votre sujet</h3>
            <label className="field">
              <span>Exercice</span>
              <select className="input" value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}>
                <option value="">— Libre —</option>
                {data.exercises.map((item) => <option key={item.id} value={item.id}>{item.icon} {item.title}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Famille de thème</span>
              <select className="input" value={themeId} onChange={(e) => setThemeId(e.target.value)}>
                <option value="">— Aucune —</option>
                {data.themes.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </label>
            <div className="field">
              <span>Objectif</span>
              <div className="chips">
                {["", "zero-euh", "débit", "clarté"].map((item) => (
                  <button key={item || "none"} className={`chip ${goal === item ? "selected" : ""}`} onClick={() => setGoal(item)}>
                    {item === "" ? "Libre" : item === "zero-euh" ? "🚫 Zéro euh" : item}
                  </button>
                ))}
              </div>
            </div>
            <div className="notice">{prompt}</div>
          </div>

          <div className="card">
            <h3>2. Parlez</h3>
            <VoiceRecorder onResult={handleResult} />
          </div>
        </div>

        <div className="grid">
          <div className="card center">
            <h3>Votre score</h3>
            <ProgressRing value={analysis?.score ?? 0} size={150} label={analysis ? "sur 100" : "en attente"} />
          </div>

          {analysis && result && (
            <div className="card">
              <h3>Anneau de parole</h3>
              <div className="segments">
                {analysis.metrics.segments.length ? analysis.metrics.segments.map((segment, index) => (
                  <div
                    key={index}
                    className={`segment ${segment.kind}`}
                    style={{ width: `${Math.max(2, ((segment.end - segment.start) / result.durationMs) * 100)}%` }}
                    title={`${segment.kind === "speech" ? "Parole" : "Pause"} · ${Math.round(segment.end - segment.start)} ms`}
                  />
                )) : <div className="segment speech" style={{ width: "100%" }} />}
              </div>
              <div className="segment-legend">
                <span><i className="legend-dot" style={{ background: "var(--accent)" }} />Parole</span>
                <span><i className="legend-dot" style={{ background: "rgba(255,200,87,.5)" }} />Pauses</span>
              </div>
              <div className="metrics">
                <div className="metric"><strong>{analysis.metrics.wordsPerMinute}</strong><span>mots / min</span></div>
                <div className="metric"><strong>{analysis.metrics.wordCount}</strong><span>mots</span></div>
                <div className="metric"><strong>{analysis.metrics.fillers.length}</strong><span>hésitations</span></div>
                <div className="metric"><strong>{analysis.metrics.pauseCount}</strong><span>pauses</span></div>
                <div className="metric"><strong>{analysis.metrics.averagePitch} Hz</strong><span>hauteur estimée</span></div>
              </div>
              <h3>Retour de l&apos;agent</h3>
              <ul className="feedback-list">{analysis.feedback.map((item, i) => <li key={i}>{item}</li>)}</ul>
              {saved ? (
                <p className="notice ok" style={{ marginTop: 14 }}>Séance enregistrée dans votre compte.</p>
              ) : (
                <button className="btn primary full" style={{ marginTop: 14 }} disabled={busy} onClick={save}>
                  {busy ? "Enregistrement…" : "Enregistrer cette séance"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default function EntrainementPage() {
  return <Gate><Suspense fallback={<div className="card"><p className="muted">Chargement…</p></div>}><Practice /></Suspense></Gate>;
}
