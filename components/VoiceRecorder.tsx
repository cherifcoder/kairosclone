"use client";

import { useEffect, useRef, useState } from "react";
import type { VoiceSegment } from "@/lib/types";

export type RecordingResult = {
  transcript: string;
  durationMs: number;
  segments: VoiceSegment[];
  averageVolume: number;
  averagePitch: number;
  audioDataUrl?: string;
};

type Props = {
  onResult: (result: RecordingResult) => void;
  onStatus?: (message: string) => void;
  maxSeconds?: number;
  label?: string;
};

type Sample = { t: number; rms: number; pitch: number };

export default function VoiceRecorder({ onResult, onStatus, maxSeconds = 180, label = "Enregistrer ma voix" }: Props) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [liveText, setLiveText] = useState("");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [micReady, setMicReady] = useState<boolean | null>(null);
  const [speechReady, setSpeechReady] = useState(false);
  const [transcribing, setTranscribing] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recognitionRef = useRef<any>(null);
  const chunksRef = useRef<Blob[]>([]);
  const samplesRef = useRef<Sample[]>([]);
  const startTimeRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const samplerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const finalTextRef = useRef("");
  const typedRef = useRef("");

  useEffect(() => {
    const SR = typeof window !== "undefined" ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;
    const hasMic = typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices);
    setMicReady(hasMic);
    setSpeechReady(Boolean(SR));
    return () => stopAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopAll() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (samplerRef.current) clearInterval(samplerRef.current);
    intervalRef.current = null;
    samplerRef.current = null;
    try { recognitionRef.current?.stop(); } catch { /* noop */ }
    recognitionRef.current = null;
    try { if (recorderRef.current?.state !== "inactive") recorderRef.current?.stop(); } catch { /* noop */ }
    recorderRef.current = null;
    try { streamRef.current?.getTracks().forEach((t) => t.stop()); } catch { /* noop */ }
    streamRef.current = null;
    try { void audioCtxRef.current?.close(); } catch { /* noop */ }
    audioCtxRef.current = null;
  }

  function buildSegments(): VoiceSegment[] {
    const samples = samplesRef.current;
    if (!samples.length) return [];
    const segments: VoiceSegment[] = [];
    let currentKind: VoiceSegment["kind"] = samples[0].rms > 6 ? "speech" : "pause";
    let start = 0;
    for (let i = 1; i <= samples.length; i++) {
      const kind = i < samples.length ? (samples[i].rms > 6 ? "speech" : "pause") : currentKind;
      if (kind !== currentKind || i === samples.length) {
        segments.push({ start, end: samples[Math.min(i - 1, samples.length - 1)].t, kind: currentKind });
        start = samples[i]?.t ?? samples[samples.length - 1].t;
        currentKind = kind;
      }
    }
    return segments.filter((s) => s.end - s.start > 100);
  }

  async function transcribeBlob(blob: Blob): Promise<string> {
    const form = new FormData();
    form.append("audio", blob, "enregistrement.webm");
    const response = await fetch("/api/ai/transcribe", { method: "POST", body: form });
    const data = (await response.json().catch(() => ({}))) as { text?: string; error?: string };
    if (!response.ok) throw new Error(data.error || "Transcription IA impossible.");
    return (data.text || "").trim();
  }

  function analyzeTyped() {
    const transcript = (typedRef.current || liveText || "").trim();
    if (!transcript) {
      setError("Écrivez ou dictez votre texte avant de l'analyser.");
      return;
    }
    const words = transcript.split(/\s+/).filter(Boolean).length;
    const durationMs = Math.max(15000, Math.min(180000, words * 450));
    onStatus?.("Analyse du texte…");
    onResult({
      transcript,
      durationMs,
      segments: [],
      averageVolume: 55,
      averagePitch: 180,
    });
  }

  async function start() {
    setError("");
    finalTextRef.current = "";
    typedRef.current = "";
    setLiveText("");
    setTyped("");
    samplesRef.current = [];
    chunksRef.current = [];

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Votre navigateur ne permet pas l'enregistrement audio. Vous pouvez saisir votre texte manuellement ci-dessous.");
      onStatus?.("Mode manuel");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.start(250);

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx: AudioContext = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      const buffer = new Uint8Array(analyser.fftSize);

      startTimeRef.current = Date.now();
      samplerRef.current = setInterval(() => {
        analyser.getByteTimeDomainData(buffer);
        let sum = 0;
        let crossings = 0;
        let previous = buffer[0] - 128;
        for (let i = 0; i < buffer.length; i++) {
          const value = buffer[i] - 128;
          sum += value * value;
          if ((value >= 0) !== (previous >= 0)) crossings++;
          previous = value;
        }
        const rms = Math.sqrt(sum / buffer.length);
        const rawPitch = (crossings / 2) * (ctx.sampleRate / buffer.length);
        const pitch = rms > 6 ? Math.max(80, Math.min(400, rawPitch)) : 0;
        samplesRef.current.push({ t: Date.now() - startTimeRef.current, rms, pitch });
      }, 120);

      intervalRef.current = setInterval(() => {
        const seconds = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsed(seconds);
        if (seconds >= maxSeconds) finish();
      }, 200);

      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SR) {
        const recognition = new SR();
        recognition.lang = "fr-FR";
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.onresult = (event: any) => {
          let final = "";
          let interim = "";
          for (let i = 0; i < event.results.length; i++) {
            const item = event.results[i];
            if (item.isFinal) final += `${item[0].transcript} `;
            else interim += item[0].transcript;
          }
          finalTextRef.current = final.trim();
          setLiveText(`${final}${interim}`.trim());
        };
        recognition.onerror = (event: any) => {
          const code = event?.error;
          if (code === "not-allowed" || code === "service-not-allowed") {
            setError("La dictée du navigateur est bloquée. Autorisez le micro ou saisissez votre texte ; l'enregistrement continue.");
          } else if (code === "audio-capture") {
            setError("Aucun microphone détecté. Vous pouvez saisir votre texte et l'analyser.");
          } else if (code === "network") {
            setError("La dictée du navigateur a perdu la connexion. Votre texte reste modifiable ci-dessous.");
          }
        };
        try { recognition.start(); recognitionRef.current = recognition; } catch { /* noop */ }
      }

      setRecording(true);
      onStatus?.("Enregistrement en cours…");
    } catch {
      setError("Accès au micro refusé. Autorisez-le dans les réglages du navigateur ou saisissez votre texte manuellement.");
      onStatus?.("Mode manuel");
    }
  }

  function finish() {
    if (!recording && !recorderRef.current) {
      analyzeTyped();
      return;
    }

    const durationMs = Date.now() - startTimeRef.current;
    const samples = samplesRef.current;
    const speechSamples = samples.filter((s) => s.pitch > 0);
    const averageVolume = samples.length
      ? Math.min(100, Math.round((samples.reduce((a, s) => a + s.rms, 0) / samples.length) * 6))
      : 50;
    const averagePitch = speechSamples.length
      ? Math.round(speechSamples.reduce((a, s) => a + s.pitch, 0) / speechSamples.length)
      : 180;

    const recorder = recorderRef.current;
    if (!recorder) {
      analyzeTyped();
      return;
    }

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: chunksRef.current[0]?.type || "audio/webm" });
      const reader = new FileReader();
      reader.onloadend = async () => {
        let transcript = (finalTextRef.current || typedRef.current || "").trim();

        if (!transcript && blob.size) {
          setTranscribing(true);
          onStatus?.("Transcription avec l'IA en ligne…");
          try {
            transcript = await transcribeBlob(blob);
          } catch (error) {
            setError(error instanceof Error ? error.message : "Transcription IA impossible.");
          } finally {
            setTranscribing(false);
          }
        }

        const result: RecordingResult = {
          transcript,
          durationMs,
          segments: buildSegments(),
          averageVolume,
          averagePitch,
          audioDataUrl: typeof reader.result === "string" ? reader.result : undefined,
        };
        onResult(result);
      };
      reader.onerror = () => onResult({
        transcript: (finalTextRef.current || typedRef.current || "").trim(),
        durationMs,
        segments: buildSegments(),
        averageVolume,
        averagePitch,
      });
      reader.readAsDataURL(blob);
    };

    stopAll();
    setRecording(false);
    setElapsed(0);
    onStatus?.("Analyse en cours…");
  }

  return (
    <div className="recorder">
      <div className="recorder-head">
        <div className={`mic-dot ${recording ? "active" : ""}`} aria-hidden>🎙️</div>
        <div>
          <strong>{label}</strong>
          <p className="muted small">{recording ? `${elapsed}s / ${maxSeconds}s` : "Jusqu'à 3 minutes par essai"}</p>
        </div>
      </div>

      {error && <p className="notice error">{error}</p>}
      {transcribing && <p className="notice">Transcription avec l&apos;IA en ligne…</p>}

      <div className="recorder-actions">
        {!recording ? (
          <button className="btn primary" onClick={start}>▶ Démarrer</button>
        ) : (
          <button className="btn danger" onClick={finish}>■ Arrêter et analyser</button>
        )}
        {!recording && (typed || liveText) && (
          <button className="btn ghost" onClick={analyzeTyped} disabled={transcribing}>
            Analyser mon texte
          </button>
        )}
      </div>

      <label className="field">
        <span>
          Transcription{" "}
          {recording && speechReady ? "(reconnue automatiquement)" : "(saisissez ou corrigez votre texte)"}
        </span>
        <textarea
          rows={5}
          value={liveText || typed}
          placeholder="Ce que vous dites à voix haute apparaîtra ici…"
          onChange={(event) => {
            typedRef.current = event.target.value;
            setTyped(event.target.value);
            if (!recording) setLiveText(event.target.value);
          }}
        />
      </label>
      {recording && liveText && <p className="muted small">Reconnaissance vocale en direct…</p>}
      {!speechReady && micReady !== null && (
        <p className="muted small">
          La dictée automatique n&apos;est pas disponible dans ce navigateur. L&apos;enregistrement audio reste possible, et
          la transcription IA peut être activée avec GROQ_API_KEY.
        </p>
      )}
    </div>
  );
}
