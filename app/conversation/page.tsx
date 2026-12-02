"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Gate from "@/components/Gate";
import DictationButton from "@/components/DictationButton";
import { apiFetch } from "@/components/AuthProvider";
import { catalog } from "@/lib/seed";
import type { AiProviderInfo, Conversation } from "@/lib/types";

const MAX_SECONDS = 180;

type ProvidersResponse = {
  providers: AiProviderInfo[];
  defaults: { provider: string; model: string };
  transcription: { available: boolean; provider: string | null; model?: string; hint?: string };
};

type ReplyResponse = {
  conversation: Conversation;
  provider?: string;
  model?: string;
  online?: boolean;
  warning?: string;
  suggestion?: string;
};

const FALLBACK_PROVIDERS: AiProviderInfo[] = [
  {
    id: "auto",
    label: "Auto — meilleure IA gratuite",
    description: "Essaie les IA configurées, puis Pollinations gratuit, puis l'agent local.",
    online: true,
    free: true,
    requiresKey: false,
    available: true,
    models: [],
    defaultModel: "",
  },
  {
    id: "pollinations",
    label: "Pollinations — gratuite, sans clé",
    description: "IA en ligne gratuite, sans inscription.",
    online: true,
    free: true,
    requiresKey: false,
    available: true,
    models: [{ id: "openai-fast", label: "OpenAI Fast (gratuit)", free: true }],
    defaultModel: "openai-fast",
  },
  {
    id: "local",
    label: "Agent local — hors ligne",
    description: "Réponses préprogrammées, sans Internet.",
    online: false,
    free: true,
    requiresKey: false,
    available: true,
    models: [{ id: "local", label: "Agent local", free: true }],
    defaultModel: "local",
  },
];

function ConversationPageContent() {
  const [sceneId, setSceneId] = useState(catalog.scenes[0]?.id || "libre");
  const [personaId, setPersonaId] = useState(catalog.personas[0]?.id || "bienveillant");
  const [topicId, setTopicId] = useState("");
  const [providerId, setProviderId] = useState("auto");
  const [modelId, setModelId] = useState("");
  const [providers, setProviders] = useState<AiProviderInfo[]>(FALLBACK_PROVIDERS);
  const [providersLoaded, setProvidersLoaded] = useState(false);
  const [transcription, setTranscription] = useState<ProvidersResponse["transcription"]>({
    available: false,
    provider: null,
  });
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [history, setHistory] = useState<Conversation[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [input, setInput] = useState("");
  const [seconds, setSeconds] = useState(MAX_SECONDS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dictationError, setDictationError] = useState("");
  const [activeAi, setActiveAi] = useState<{ provider: string; model?: string; online?: boolean } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const chatRef = useRef<HTMLDivElement | null>(null);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const data = await apiFetch<{ conversations: Conversation[] }>("/api/conversations");
      setHistory(Array.isArray(data.conversations) ? data.conversations : []);
    } catch {
      /* l'historique n'est pas bloquant */
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void apiFetch<ProvidersResponse>("/api/ai/providers")
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data.providers) && data.providers.length ? data.providers : FALLBACK_PROVIDERS;
        setProviders(list);
        setProvidersLoaded(true);
        setTranscription(data.transcription || { available: false, provider: null });
        const wanted = data.defaults?.provider || "auto";
        const provider = list.find((item) => item.id === wanted) || list[0];
        setProviderId(provider.id);
        setModelId(provider.id === "auto" || provider.id === "local" ? "" : data.defaults?.model || provider.defaultModel || "");
      })
      .catch(() => {
        if (cancelled) return;
        setProviders(FALLBACK_PROVIDERS);
        setProvidersLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (!conversation || conversation.status === "finished" || seconds <= 0) return;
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

  useEffect(() => {
    const element = chatRef.current;
    if (element) element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
  }, [conversation?.messages.length, busy]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      document.documentElement.style.setProperty("--vvh", `${Math.round(viewport.height)}px`);
      document.documentElement.style.setProperty("--vv-top", `${Math.round(viewport.offsetTop)}px`);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      document.documentElement.style.removeProperty("--vvh");
      document.documentElement.style.removeProperty("--vv-top");
    };
  }, []);

  useEffect(() => {
    document.body.dataset.chatOpen = conversation ? "true" : "false";
    return () => {
      delete document.body.dataset.chatOpen;
    };
  }, [conversation]);

  function resizeComposer() {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 132)}px`;
  }

  useEffect(() => {
    resizeComposer();
  }, [input]);

  const selectedProvider = useMemo(
    () => providers.find((provider) => provider.id === providerId) || providers[0],
    [providers, providerId],
  );
  const modelOptions = selectedProvider?.models || [];
  const canStart = providersLoaded && (!selectedProvider?.requiresKey || Boolean(selectedProvider?.available));

  const scene = catalog.scenes.find((item) => item.id === sceneId) || catalog.scenes[0];
  const persona = catalog.personas.find((item) => item.id === personaId) || catalog.personas[0];
  const activeScene = conversation
    ? catalog.scenes.find((item) => item.id === conversation.sceneId) || scene
    : scene;
  const activePersona = conversation
    ? catalog.personas.find((item) => item.id === conversation.personaId) || persona
    : persona;

  function providerLabel(id?: string) {
    if (!id) return "Auto";
    return providers.find((provider) => provider.id === id)?.label || (id === "local" ? "Agent local" : id);
  }

  function changeProvider(nextId: string) {
    setProviderId(nextId);
    const provider = providers.find((item) => item.id === nextId);
    setModelId(nextId === "auto" || nextId === "local" ? "" : provider?.defaultModel || "");
  }

  async function start() {
    if (!canStart) return;
    setBusy(true);
    setError("");
    setNotice("");
    setDictationError("");
    try {
      const data = await apiFetch<{ conversation: Conversation }>("/api/conversations", {
        method: "POST",
        body: JSON.stringify({
          sceneId,
          personaId,
          topicId,
          aiProvider: providerId,
          aiModel: modelId || undefined,
        }),
      });
      setConversation(data.conversation);
      setSeconds(MAX_SECONDS);
      setInput("");
      setActiveAi({
        provider: data.conversation.aiProvider || providerId,
        model: data.conversation.aiModel || modelId || undefined,
        online: (data.conversation.aiProvider || providerId) !== "local",
      });
      void loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de démarrer la discussion.");
    } finally {
      setBusy(false);
    }
  }

  async function resume(id?: string) {
    if (!id || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    setDictationError("");
    try {
      const data = await apiFetch<{ conversation: Conversation }>(`/api/conversations/${id}`);
      setConversation(data.conversation);
      setSceneId(data.conversation.sceneId);
      setPersonaId(data.conversation.personaId);
      setTopicId(data.conversation.topicId || "");
      setProviderId(data.conversation.aiProvider || "auto");
      setModelId(data.conversation.aiModel || "");
      setSeconds(MAX_SECONDS);
      setInput("");
      setActiveAi({
        provider: data.conversation.aiProvider || "auto",
        model: data.conversation.aiModel,
        online: (data.conversation.aiProvider || "auto") !== "local",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de reprendre cette discussion.");
    } finally {
      setBusy(false);
    }
  }

  async function post(payload: { text?: string; interrupt?: boolean; finish?: boolean }): Promise<ReplyResponse | null> {
    if (!conversation?.id) return null;
    const data = await apiFetch<ReplyResponse>(`/api/conversations/${conversation.id}/messages`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setConversation(data.conversation);
    if (data.provider) {
      setActiveAi({ provider: data.provider, model: data.model, online: data.online });
    }
    if (data.warning) setNotice(data.warning);
    else if (payload.text) setNotice("");
    return data;
  }

  async function send() {
    const text = input.trim();
    if (!text || busy || !conversation || conversation.status !== "active") return;
    setInput("");
    setBusy(true);
    setError("");
    setNotice("");
    setDictationError("");
    try {
      await post({ text });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de l'envoi.");
      setInput(text);
    } finally {
      setBusy(false);
    }
  }

  async function interrupt() {
    if (!conversation || busy || conversation.status !== "active") return;
    setBusy(true);
    setError("");
    try {
      await post({ interrupt: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'interrompre.");
    } finally {
      setBusy(false);
    }
  }

  async function finish(auto = false) {
    if (!conversation || conversation.status !== "active") return;
    setBusy(true);
    try {
      await post({ finish: true });
      void loadHistory();
    } catch {
      if (!auto) setError("Impossible de terminer la discussion.");
    } finally {
      setBusy(false);
    }
  }

  function backToSetup() {
    setConversation(null);
    setActiveAi(null);
    setInput("");
    setError("");
    setNotice("");
    setDictationError("");
    setSeconds(MAX_SECONDS);
    void loadHistory();
  }

  const timerLabel = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <>
      <div className="page-head">
        <h1>Discussions avec une IA en ligne</h1>
        <p>
          Choisissez une IA gratuite, puis discutez librement ou jouez une scène. Vos échanges sont enregistrés et
          reprenables dans « Mes discussions ».
        </p>
      </div>

      <div className={`grid grid-2 conversation-page ${conversation ? "chat-open" : ""}`}>
        <div className="grid config-column">
          <div className="card">
            <h3>{conversation ? "Discussion en cours" : "Nouvelle discussion"}</h3>
            <label className="field">
              <span>Scène</span>
              <select
                className="input"
                value={sceneId}
                disabled={Boolean(conversation)}
                onChange={(event) => setSceneId(event.target.value)}
              >
                {catalog.scenes.map((item) => (
                  <option key={item.id} value={item.id}>{item.icon} {item.title}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Caractère de l&apos;interlocuteur</span>
              <select
                className="input"
                value={personaId}
                disabled={Boolean(conversation)}
                onChange={(event) => setPersonaId(event.target.value)}
              >
                {catalog.personas.map((item) => (
                  <option key={item.id} value={item.id}>{item.icon} {item.title}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Thème (optionnel)</span>
              <select
                className="input"
                value={topicId}
                disabled={Boolean(conversation)}
                onChange={(event) => setTopicId(event.target.value)}
              >
                <option value="">— Aucun —</option>
                {catalog.themes.map((item) => (
                  <option key={item.id} value={item.id}>{item.title}</option>
                ))}
              </select>
            </label>

            <div className="ai-picker">
              <label className="field">
                <span>IA en ligne</span>
                <select
                  className="input"
                  value={providerId}
                  disabled={Boolean(conversation)}
                  onChange={(event) => changeProvider(event.target.value)}
                >
                  {providers.map((provider) => (
                    <option key={provider.id} value={provider.id}>
                      {provider.label}
                      {provider.requiresKey && !provider.available ? " — clé requise" : ""}
                    </option>
                  ))}
                </select>
              </label>

              {modelOptions.length > 1 && (
                <label className="field">
                  <span>Modèle</span>
                  <select
                    className="input"
                    value={modelId}
                    disabled={Boolean(conversation)}
                    onChange={(event) => setModelId(event.target.value)}
                  >
                    {modelOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}{option.free ? " · gratuit" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <p className="muted small" style={{ marginTop: -6 }}>
                {selectedProvider?.description}
              </p>

              {selectedProvider?.requiresKey && !selectedProvider?.available && (
                <div className="notice warn">
                  <strong>Clé requise.</strong> Ajoutez <code>{selectedProvider.keyEnv}</code> dans{" "}
                  <code>.env.local</code>, puis rechargez la page.
                  {selectedProvider.keyUrl && (
                    <>
                      {" "}
                      <a href={selectedProvider.keyUrl} target="_blank" rel="noreferrer">Créer une clé gratuite →</a>
                    </>
                  )}
                </div>
              )}

              <details className="provider-help">
                <summary>Activer plusieurs IA gratuites</summary>
                <ul className="feedback-list">
                  <li><strong>Pollinations</strong> : aucune clé, déjà actif.</li>
                  <li><strong>Groq</strong> : clé gratuite sur console.groq.com → <code>GROQ_API_KEY</code>.</li>
                  <li><strong>OpenRouter</strong> : clé gratuite sur openrouter.ai/keys → <code>OPENROUTER_API_KEY</code>.</li>
                  <li><strong>Gemini</strong> : clé gratuite sur aistudio.google.com/apikey → <code>GEMINI_API_KEY</code>.</li>
                  <li><strong>Mistral</strong> : console.mistral.ai/api-keys → <code>MISTRAL_API_KEY</code>.</li>
                  <li><strong>Cerebras</strong> : cloud.cerebras.ai → <code>CEREBRAS_API_KEY</code>.</li>
                </ul>
                <p className="muted small">Ajoutez les clés dans <code>.env.local</code>, redémarrez le serveur, puis choisissez l&apos;IA ci-dessus.</p>
              </details>
            </div>

            {!conversation ? (
              <button className="btn primary full" disabled={busy || !canStart} onClick={start}>
                {busy
                  ? "Démarrage…"
                  : !providersLoaded
                    ? "Chargement des IA…"
                    : !canStart
                      ? "Choisissez une IA disponible"
                      : "Démarrer la discussion"}
              </button>
            ) : (
              <>
                <div className="row spread" style={{ marginTop: 12 }}>
                  <span className="timer">⏱ {timerLabel}</span>
                  <span className={`pill ${conversation.status === "active" ? "green" : ""}`}>
                    {conversation.status === "active" ? "En cours" : "Terminée"}
                  </span>
                </div>
                <div className="row gap wrap" style={{ marginTop: 12 }}>
                  <button className="btn danger" disabled={busy || conversation.status !== "active"} onClick={() => finish()}>
                    Terminer
                  </button>
                  <button className="btn ghost" onClick={backToSetup}>Retour aux discussions</button>
                </div>
              </>
            )}

            <p className="muted small" style={{ marginTop: 12 }}>
              {selectedProvider?.id === "local"
                ? "L'agent local fonctionne hors ligne, sans appel réseau."
                : "Vos messages sont envoyés à l'IA en ligne choisie. L'audio n'est envoyé que si vous utilisez le micro."}
            </p>
          </div>

          <div className="card history-card">
            <div className="row spread">
              <h3 style={{ margin: 0 }}>Mes discussions</h3>
              <button className="link-btn" onClick={() => void loadHistory()} disabled={historyLoading}>
                {historyLoading ? "…" : "Rafraîchir"}
              </button>
            </div>
            {history.length === 0 ? (
              <p className="muted small" style={{ marginTop: 12 }}>
                Aucune discussion pour le moment. Lancez-en une, elle apparaîtra ici.
              </p>
            ) : (
              <div className="history-list">
                {history.slice(0, 8).map((item) => {
                  const itemScene = catalog.scenes.find((entry) => entry.id === item.sceneId);
                  const itemPersona = catalog.personas.find((entry) => entry.id === item.personaId);
                  return (
                    <button
                      type="button"
                      key={item.id}
                      className={`history-item ${conversation?.id === item.id ? "active" : ""}`}
                      onClick={() => void resume(item.id)}
                      disabled={busy}
                    >
                      <span className="history-icon">{itemScene?.icon || "💬"}</span>
                      <span className="history-main">
                        <strong>{itemScene?.title || "Discussion"}</strong>
                        <small>
                          {itemPersona?.title || "IA"} · {item.status === "finished" ? "terminée" : "en cours"} ·{" "}
                          {new Date(item.startedAt).toLocaleDateString("fr-FR")}
                        </small>
                      </span>
                      <span className="history-count">{item.messages?.length || 0}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <p className="muted small" style={{ marginTop: 10 }}>
              Vos discussions sont enregistrées dans votre compte et disponibles à tout moment.
            </p>
          </div>

          <div className="card">
            <h3>Astuces</h3>
            <ul className="feedback-list">
              <li>Pour une discussion libre, choisissez « Discussion libre » et posez vos questions à l&apos;IA.</li>
              <li>Appuyez sur « Interrompre » pour travailler votre répartie.</li>
              <li>Le débrief compte vos interventions et vos hésitations.</li>
            </ul>
            <p className="muted small">
              IA active : {providerLabel(activeAi?.provider || providerId)}
              {activeAi?.model ? ` · ${activeAi.model}` : ""}. Le mode Auto bascule automatiquement si une IA ne répond pas.
            </p>
          </div>
        </div>

        <div className="card chat-card">
          {!conversation ? (
            <div className="center chat-empty">
              <div className="empty-icon">💬</div>
              <p className="muted">Démarrez une discussion ou reprenez-en une dans « Mes discussions ».</p>
            </div>
          ) : (
            <>
              <div className="chat-head">
                <div className="row spread gap">
                  <div>
                    <h3 style={{ margin: 0 }}>{activeScene.icon} {activeScene.title}</h3>
                    <p className="muted small ai-line">
                      {activeAi?.online ? "🌐 IA en ligne" : "💻 Agent local"} · {providerLabel(activeAi?.provider)}
                      {activeAi?.model ? ` · ${activeAi.model}` : ""}
                    </p>
                  </div>
                  <div className="row gap">
                    {conversation.status === "active" && <span className="timer" title="Temps restant">⏱ {timerLabel}</span>}
                    <button className="btn small ghost chat-back" onClick={backToSetup} title="Retour aux discussions">←</button>
                  </div>
                </div>
                {conversation.status === "active" && (
                  <div className="row gap wrap chat-actions">
                    <button className="btn small ghost" disabled={busy} onClick={interrupt}>✋ Interrompre</button>
                    <button className="btn small danger" disabled={busy} onClick={() => finish()}>Terminer</button>
                  </div>
                )}
              </div>

              <div className="chat" ref={chatRef}>
                {conversation.messages.map((message, index) => (
                  <div key={index} className={`msg ${message.role === "user" ? "user" : "assistant"}`}>
                    {message.text}
                    <small>
                      {message.role === "user" ? "Vous" : activePersona.title} ·{" "}
                      {new Date(message.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                    </small>
                  </div>
                ))}
                {busy && conversation.status === "active" && (
                  <div className="msg assistant typing" aria-live="polite">
                    <span className="typing-dots" aria-hidden><i /><i /><i /></span> L&apos;IA réfléchit…
                  </div>
                )}
                {conversation.status === "finished" && conversation.debrief && (
                  <div className="notice ok">
                    <strong>Débrief</strong>
                    <ul className="feedback-list">
                      {conversation.debrief.map((item, index) => <li key={index}>{item}</li>)}
                    </ul>
                  </div>
                )}
              </div>

              {conversation.status === "active" ? (
                <div className="chat-compose">
                  <DictationButton
                    value={input}
                    onChange={setInput}
                    onError={setDictationError}
                    disabled={busy}
                    transcriptionAvailable={transcription.available}
                    transcriptionHint={transcription.hint}
                  />
                  <textarea
                    ref={textareaRef}
                    className="input chat-input"
                    value={input}
                    rows={1}
                    maxLength={1200}
                    placeholder={busy ? "L'IA répond…" : "Votre message…"}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        void send();
                      }
                    }}
                    enterKeyHint="send"
                    autoComplete="off"
                    dir="auto"
                  />
                  <button className="btn primary send-btn" disabled={busy || !input.trim()} onClick={send}>
                    Envoyer
                  </button>
                </div>
              ) : (
                <div className="notice ok" style={{ marginTop: 12 }}>
                  Discussion terminée.{" "}
                  <button className="link-btn" onClick={backToSetup}>Voir mes discussions</button>
                </div>
              )}

              <p className="composer-hint muted small">
                Entrée pour envoyer · Maj+Entrée pour un retour à la ligne.
              </p>
              {dictationError && <p className="notice warn" style={{ marginTop: 8 }}>{dictationError}</p>}
              {notice && <p className="notice warn" style={{ marginTop: 8 }}>{notice}</p>}
              {error && <p className="notice error" style={{ marginTop: 8 }}>{error}</p>}
            </>
          )}
        </div>
      </div>
    </>
  );
}

export default function ConversationPage() {
  return <Gate><ConversationPageContent /></Gate>;
}
