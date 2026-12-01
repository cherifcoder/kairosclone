"use client";

import { useEffect, useRef, useState } from "react";
import Gate from "@/components/Gate";
import { apiFetch } from "@/components/AuthProvider";
import { catalog } from "@/lib/seed";
import type { Conversation } from "@/lib/types";

const MAX_SECONDS = 180;

function ConversationPageContent() {
  const [sceneId, setSceneId] = useState(catalog.scenes[0].id);
  const [personaId, setPersonaId] = useState(catalog.personas[0].id);
  const [topicId, setTopicId] = useState("");
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [input, setInput] = useState("");
  const [seconds, setSeconds] = useState(MAX_SECONDS);
  const [busy, setBusy] = useState(false);
  const [provider, setProvider] = useState("local");
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation?.messages.length]);

  useEffect(() => {
    if (!conversation || conversation.status === "finished") return;
    const timer = setInterval(() => {
      setSeconds((current) => {
        if (current <= 1) {
          clearInterval(timer);
          void finish(true);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation?.id, conversation?.status]);

  async function start() {
    setBusy(true);
    setError("");
    try {
      const data = await apiFetch<{ conversation: Conversation }>("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ sceneId, personaId, topicId }),
      });
      setConversation(data.conversation);
      setSeconds(MAX_SECONDS);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de démarrer.");
    } finally {
      setBusy(false);
    }
  }

  async function post(payload: { text?: string; interrupt?: boolean; finish?: boolean }) {
    if (!conversation) return null;
    const data = await apiFetch<{ conversation: Conversation; provider?: string }>(`/api/conversations/${conversation.id}/messages`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setConversation(data.conversation);
    if (data.provider) setProvider(data.provider);
    return data.conversation;
  }

  async function send() {
    const text = input.trim();
    if (!text || busy || conversation?.status === "finished") return;
    setInput("");
    setBusy(true);
    setError("");
    try { await post({ text }); }
    catch (err) { setError(err instanceof Error ? err.message : "Échec de l'envoi."); }
    finally { setBusy(false); }
  }

  async function finish(auto = false) {
    if (!conversation || conversation.status === "finished") return;
    setBusy(true);
    try { await post({ finish: true }); }
    catch { if (!auto) setError("Impossible de terminer la conversation."); }
    finally { setBusy(false); }
  }

  function toggleListen() {
    const SR = typeof window !== "undefined" ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;
    if (!SR) { setError("La dictée vocale n'est pas disponible dans ce navigateur. Saisissez votre texte."); return; }
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    const recognition = new SR();
    recognition.lang = "fr-FR";
    recognition.interimResults = true;
    recognition.onresult = (event: any) => {
      let text = "";
      for (let i = 0; i < event.results.length; i++) text += event.results[i][0].transcript;
      setInput(text.trim());
    };
    recognition.onend = () => setListening(false);
    recognition.start();
    recognitionRef.current = recognition;
    setListening(true);
  }

  const scene = catalog.scenes.find((s) => s.id === sceneId)!;
  const persona = catalog.personas.find((p) => p.id === personaId)!;

  return (
    <>
      <div className="page-head">
        <h1>Conversation avec un agent IA</h1>
        <p>Choisissez une scène et un caractère. Parlez ou écrivez : l&apos;interlocuteur vous répond en direct et vous relance.</p>
      </div>

      <div className="grid grid-2">
        <div className="grid">
          <div className="card">
            <h3>Configuration</h3>
            <label className="field"><span>Scène</span>
              <select className="input" value={sceneId} disabled={Boolean(conversation)} onChange={(e) => setSceneId(e.target.value)}>
                {catalog.scenes.map((s) => <option key={s.id} value={s.id}>{s.icon} {s.title}</option>)}
              </select>
            </label>
            <label className="field"><span>Caractère</span>
              <select className="input" value={personaId} disabled={Boolean(conversation)} onChange={(e) => setPersonaId(e.target.value)}>
                {catalog.personas.map((p) => <option key={p.id} value={p.id}>{p.icon} {p.title}</option>)}
              </select>
            </label>
            <label className="field"><span>Thème (optionnel)</span>
              <select className="input" value={topicId} disabled={Boolean(conversation)} onChange={(e) => setTopicId(e.target.value)}>
                <option value="">— Aucun —</option>
                {catalog.themes.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
            </label>
            <p className="muted small">{scene.description} Interlocuteur {persona.tone}.</p>
            {!conversation ? (
              <button className="btn primary full" disabled={busy} onClick={start}>{busy ? "Démarrage…" : "Démarrer la conversation"}</button>
            ) : (
              <div className="row spread" style={{ marginTop: 12 }}>
                <span className="timer">⏱ {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}</span>
                <button className="btn danger" disabled={busy || conversation.status === "finished"} onClick={() => finish()}>Terminer</button>
              </div>
            )}
          </div>

          <div className="card">
            <h3>Astuces</h3>
            <ul className="feedback-list">
              <li>Répondez en 2 à 4 phrases, puis laissez votre interlocuteur réagir.</li>
              <li>Appuyez sur « Interrompre » pour travailler votre répartie.</li>
              <li>Le débrief compte vos interventions et vos hésitations.</li>
            </ul>
            <p className="muted small">Agent {provider === "external" ? "LLM externe" : "local gratuit"} · aucune donnée audio n&apos;est envoyée à un tiers.</p>
          </div>
        </div>

        <div className="card">
          <div className="row spread">
            <h3 style={{ margin: 0 }}>Échange</h3>
            {conversation && conversation.status === "active" && <button className="btn small ghost" onClick={() => void post({ interrupt: true })}>✋ Interrompre</button>}
          </div>

          {!conversation ? (
            <div className="center" style={{ padding: "50px 10px" }}>
              <div className="empty-icon">💬</div>
              <p className="muted">Démarrez une conversation pour voir apparaître les messages ici.</p>
            </div>
          ) : (
            <>
              <div className="chat">
                {conversation.messages.map((message, index) => (
                  <div key={index} className={`msg ${message.role === "user" ? "user" : "assistant"}`}>
                    {message.text}
                    <small>{message.role === "user" ? "Vous" : persona.title} · {new Date(message.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</small>
                  </div>
                ))}
                {conversation.status === "finished" && conversation.debrief && (
                  <div className="notice ok">
                    <strong>Débrief</strong>
                    <ul className="feedback-list">{conversation.debrief.map((item, i) => <li key={i}>{item}</li>)}</ul>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {conversation.status === "active" && (
                <div className="chat-compose">
                  <button className={`btn ${listening ? "danger" : "ghost"}`} onClick={toggleListen} title="Dicter">{listening ? "■" : "🎙️"}</button>
                  <input
                    className="input"
                    value={input}
                    placeholder="Votre réponse…"
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") void send(); }}
                  />
                  <button className="btn primary" disabled={busy || !input.trim()} onClick={send}>Envoyer</button>
                </div>
              )}
            </>
          )}
          {error && <p className="notice error" style={{ marginTop: 12 }}>{error}</p>}
        </div>
      </div>
    </>
  );
}

export default function ConversationPage() {
  return <Gate><ConversationPageContent /></Gate>;
}
