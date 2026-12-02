"use client";

import { useEffect, useRef, useState } from "react";

type Mode = "idle" | "browser" | "recording" | "transcribing";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
  language?: string;
  transcriptionAvailable?: boolean;
  transcriptionHint?: string;
};

const ERROR_MESSAGES: Record<string, string> = {
  "not-allowed": "Micro refusé. Autorisez l'accès au microphone dans les réglages du navigateur.",
  "service-not-allowed": "La dictée est bloquée par le navigateur. Utilisez Chrome/Edge en HTTPS ou localhost.",
  "audio-capture": "Aucun microphone détecté. Vérifiez qu'un micro est branché et autorisé.",
  network: "La dictée du navigateur a perdu la connexion. Réessayez ou utilisez la transcription IA.",
  "no-speech": "Je n'ai rien entendu. Parlez un peu plus près du micro.",
  aborted: "Dictée interrompue.",
};

function speechRecognition(): any {
  if (typeof window === "undefined") return null;
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

function audioFileName(type: string): string {
  if (type.includes("mp4")) return "dictee.m4a";
  if (type.includes("ogg")) return "dictee.ogg";
  if (type.includes("wav")) return "dictee.wav";
  return "dictee.webm";
}

export default function DictationButton({
  value,
  onChange,
  onError,
  disabled = false,
  language = "fr-FR",
  transcriptionAvailable = false,
  transcriptionHint,
}: Props) {
  const [mode, setMode] = useState<Mode>("idle");
  const modeRef = useRef<Mode>("idle");
  const valueRef = useRef(value);
  const baseRef = useRef("");
  const finalRef = useRef("");
  const activeRef = useRef(false);
  const browserBrokenRef = useRef(false);
  const recognitionRef = useRef<any>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activeRef.current = false;
      try {
        recognitionRef.current?.abort?.();
      } catch {
        /* noop */
      }
      recognitionRef.current = null;
      try {
        if (recorderRef.current) recorderRef.current.onstop = null;
        if (recorderRef.current?.state !== "inactive") recorderRef.current?.stop();
      } catch {
        /* noop */
      }
      recorderRef.current = null;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  function setModeSafe(next: Mode) {
    modeRef.current = next;
    if (mountedRef.current) setMode(next);
  }

  function cleanupStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  function appendText(text: string) {
    const base = baseRef.current;
    const clean = text.trim();
    if (!clean) return;
    onChange(`${base}${base && !base.endsWith(" ") ? " " : ""}${clean}`.trim());
  }

  function startBrowser() {
    const Recognition = speechRecognition();
    if (!Recognition) return false;

    baseRef.current = valueRef.current.trim();
    finalRef.current = "";

    const recognition = new Recognition();
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    activeRef.current = true;

    recognition.onresult = (event: any) => {
      let interim = "";
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        const transcript = result[0]?.transcript || "";
        if (result.isFinal) finalRef.current = `${finalRef.current} ${transcript}`.trim();
        else interim += transcript;
      }
      const base = baseRef.current;
      const finalText = finalRef.current;
      const combined = `${base}${base && !base.endsWith(" ") ? " " : ""}${finalText}${interim ? ` ${interim}` : ""}`.trim();
      onChange(combined);
    };

    recognition.onerror = (event: any) => {
      const code = event?.error || "unknown";
      if (code === "no-speech" || code === "aborted") return;
      activeRef.current = false;
      setModeSafe("idle");
      if (code === "network" || code === "not-allowed" || code === "service-not-allowed") {
        browserBrokenRef.current = true;
      }
      onError?.(ERROR_MESSAGES[code] || `Dictée interrompue (${code}). Vous pouvez écrire votre message.`);
    };

    recognition.onend = () => {
      if (!activeRef.current) {
        setModeSafe("idle");
        return;
      }
      try {
        recognition.start();
      } catch {
        activeRef.current = false;
        setModeSafe("idle");
        onError?.("La dictée s'est arrêtée. Vous pouvez relancer le micro ou écrire votre message.");
      }
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
      setModeSafe("browser");
      return true;
    } catch {
      activeRef.current = false;
      recognitionRef.current = null;
      browserBrokenRef.current = true;
      return false;
    }
  }

  function stopBrowser() {
    activeRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      /* noop */
    }
    recognitionRef.current = null;
    setModeSafe("idle");
  }

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      onError?.("L'enregistrement audio n'est pas disponible dans ce navigateur. Écrivez votre message.");
      return;
    }

    baseRef.current = valueRef.current.trim();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;

      const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
      const mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        void finishRecording(recorder);
      };

      recorder.start(250);
      recorderRef.current = recorder;
      activeRef.current = true;
      setModeSafe("recording");
    } catch {
      cleanupStream();
      onError?.("Accès au micro refusé. Autorisez-le dans les réglages du navigateur ou écrivez votre message.");
    }
  }

  function stopRecording() {
    activeRef.current = false;
    try {
      if (recorderRef.current?.state !== "inactive") recorderRef.current?.stop();
    } catch {
      /* noop */
    }
  }

  async function finishRecording(recorder: MediaRecorder) {
    cleanupStream();
    recorderRef.current = null;

    const type = recorder.mimeType || chunksRef.current[0]?.type || "audio/webm";
    const blob = new Blob(chunksRef.current, { type });
    chunksRef.current = [];

    if (!blob.size) {
      setModeSafe("idle");
      onError?.("Aucun audio capté. Réessayez en parlant un peu plus fort.");
      return;
    }

    if (!transcriptionAvailable) {
      setModeSafe("idle");
      onError?.(
        transcriptionHint ||
          "La transcription IA n'est pas configurée. Ajoutez GROQ_API_KEY dans .env.local ou utilisez Chrome/Edge avec la dictée du navigateur.",
      );
      return;
    }

    setModeSafe("transcribing");
    try {
      const form = new FormData();
      form.append("audio", blob, audioFileName(type));
      const response = await fetch("/api/ai/transcribe", { method: "POST", body: form });
      const payload = (await response.json().catch(() => ({}))) as { text?: string; error?: string };
      if (!response.ok) throw new Error(payload.error || "Transcription impossible.");
      const text = (payload.text || "").trim();
      if (!text) throw new Error("Aucune parole détectée dans l'enregistrement.");
      appendText(text);
    } catch (error) {
      onError?.(error instanceof Error ? error.message : "Transcription impossible.");
    } finally {
      setModeSafe("idle");
    }
  }

  function toggle() {
    if (disabled || mode === "transcribing") return;
    onError?.("");

    if (mode === "browser") {
      stopBrowser();
      return;
    }
    if (mode === "recording") {
      stopRecording();
      return;
    }

    const Recognition = speechRecognition();
    if (Recognition && !browserBrokenRef.current) {
      if (startBrowser()) return;
    }
    if (transcriptionAvailable) {
      void startRecording();
      return;
    }
    if (Recognition) {
      onError?.(
        "La dictée du navigateur a échoué. Ajoutez GROQ_API_KEY dans .env.local pour activer la transcription IA de secours, ou écrivez votre message.",
      );
      return;
    }
    onError?.(
      transcriptionHint ||
        "La dictée vocale n'est pas disponible dans ce navigateur. Utilisez Chrome/Edge en HTTPS/localhost, ou écrivez votre message.",
    );
  }

  const active = mode === "browser" || mode === "recording";
  const title =
    mode === "browser"
      ? "Arrêter la dictée"
      : mode === "recording"
        ? "Arrêter et transcrire"
        : mode === "transcribing"
          ? "Transcription en cours…"
          : "Dicter mon message";

  return (
    <button
      type="button"
      className={`btn ${active ? "danger" : "ghost"} mic-btn`}
      onClick={toggle}
      disabled={disabled || mode === "transcribing"}
      title={title}
      aria-label={title}
      aria-pressed={active}
    >
      {mode === "transcribing" ? "⏳" : active ? "■" : "🎙️"}
    </button>
  );
}
