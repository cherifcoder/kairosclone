import type { SessionMetrics } from "../types";

const FILLERS = /\b(euh|em|hm|mm|du coup|en fait|alors|bon|quand même|je veux dire|tu sais)\b/gi;

export type Analysis = {
  score: number;
  metrics: SessionMetrics;
  feedback: string[];
};

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function analyzePractice(input: {
  transcript: string;
  durationMs: number;
  goal?: string;
  segments?: SessionMetrics["segments"];
  averageVolume?: number;
  averagePitch?: number;
}): Analysis {
  const transcript = (input.transcript || "").trim();
  const words = transcript.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  const durationSec = Math.max(1, input.durationMs / 1000);
  const wpm = Math.round((words.length / durationSec) * 60);
  const fillers = transcript.match(FILLERS) || [];
  const segments = input.segments || [];
  const pauses = segments.filter((s) => s.kind === "pause");
  const pauseCount = pauses.length || (transcript.match(/[,.!?;:]/g) || []).length;
  const longestPauseMs = pauses.length
    ? Math.max(...pauses.map((p) => p.end - p.start))
    : Math.min(durationSec * 1000 * 0.35, 2200);

  const metrics: SessionMetrics = {
    durationMs: input.durationMs,
    wordCount: words.length,
    wordsPerMinute: wpm,
    fillers: fillers.map((f) => f.toLowerCase()),
    pauseCount,
    longestPauseMs: Math.round(longestPauseMs),
    averageVolume: Math.round(input.averageVolume ?? 55),
    averagePitch: Math.round(input.averagePitch ?? 180),
    segments,
  };

  let score = 72;
  score += clamp(wpm, 80, 150) / 18;
  score -= fillers.length * 4;
  score -= Math.max(0, pauseCount - 4) * 1.5;
  if (words.length >= 25) score += 5;
  if (input.goal === "zero-euh") score -= fillers.length * 6;
  score = clamp(score);

  const feedback: string[] = [];
  if (!words.length) {
    feedback.push("Aucune parole détectée : essayez avec le micro ou saisissez votre texte manuellement.");
  } else {
    feedback.push(`${words.length} mots en ${Math.round(durationSec)} s, soit environ ${wpm} mots/minute.`);
    if (wpm < 100) feedback.push("Votre débit est posé : c'est bien, mais cherchez un peu plus de fluidité sur les phrases que vous connaissez.");
    else if (wpm > 155) feedback.push("Votre débit est rapide : marquez une pause après chaque idée pour être mieux compris.");
    else feedback.push("Votre débit est dans une plage confortable pour l'oral.");
  }
  if (fillers.length) {
    const unique = Array.from(new Set(fillers.map((f) => f.toLowerCase())));
    feedback.push(`Hésitations entendues : ${unique.join(", ")}. Remplacez-les par une pause d'une seconde.`);
  } else if (words.length) {
    feedback.push("Aucun mot de remplissage détecté : bonne maîtrise de vos appuis.");
  }
  if (pauseCount > 6) feedback.push(`${pauseCount} pauses détectées : certaines sont longues, respirez avant de reprendre.`);
  else if (words.length) feedback.push("Vos pauses sont bien réparties, elles structurent votre propos.");
  feedback.push("Ces mesures sont indicatives et ne constituent pas un diagnostic.");

  return { score, metrics, feedback };
}
