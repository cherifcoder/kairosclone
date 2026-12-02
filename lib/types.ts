export type ObjectIdLike = string;

export interface User {
  _id?: ObjectIdLike;
  id?: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
  level: "débutant" | "intermédiaire" | "avancé";
  goals: string[];
  topics: string[];
  audioRetention: boolean;
  streak: number;
  lastPracticeDate?: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  level: User["level"];
  goals: string[];
  topics: string[];
  audioRetention: boolean;
  streak: number;
  createdAt: string;
  lastPracticeDate?: string;
}

export interface VoiceSegment {
  start: number;
  end: number;
  kind: "speech" | "pause";
}

export interface SessionMetrics {
  durationMs: number;
  wordCount: number;
  wordsPerMinute: number;
  fillers: string[];
  pauseCount: number;
  longestPauseMs: number;
  averageVolume: number;
  averagePitch: number;
  segments: VoiceSegment[];
}

export interface PracticeSession {
  _id?: ObjectIdLike;
  id?: string;
  userId: string;
  title: string;
  mode: "libre" | "lecture" | "improvisation" | "mot-du-jour" | "quiz";
  topicId?: string;
  transcript: string;
  metrics: SessionMetrics;
  score: number;
  feedback: string[];
  audioDataUrl?: string;
  createdAt: string;
}

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  text: string;
  at: string;
}

export interface Conversation {
  _id?: ObjectIdLike;
  id?: string;
  userId: string;
  sceneId: string;
  personaId: string;
  topicId?: string;
  aiProvider?: string;
  aiModel?: string;
  messages: ChatMessage[];
  status: "active" | "finished";
  startedAt: string;
  endedAt?: string;
  debrief?: string[];
}

export interface Scene {
  id: string;
  title: string;
  icon: string;
  description: string;
  starter: string;
  questions: string[];
}

export interface Persona {
  id: string;
  title: string;
  icon: string;
  description: string;
  tone: string;
}

export interface ThemeFamily {
  id: string;
  title: string;
  icon: string;
  prompts: string[];
}

export interface Exercise {
  id: string;
  title: string;
  kind: PracticeSession["mode"];
  icon: string;
  duration: string;
  instruction: string;
  prompt: string;
}

export interface ProgramDay {
  day: number;
  title: string;
  task: string;
  mode: PracticeSession["mode"];
}

export interface Program {
  id: string;
  title: string;
  icon: string;
  goal: string;
  duration: string;
  description: string;
  days: ProgramDay[];
}

export interface Catalog {
  scenes: Scene[];
  personas: Persona[];
  themes: ThemeFamily[];
  exercises: Exercise[];
  programs: Program[];
}

export interface AiModelInfo {
  id: string;
  label: string;
  free: boolean;
  note?: string;
}

export interface AiProviderInfo {
  id: string;
  label: string;
  description: string;
  online: boolean;
  free: boolean;
  requiresKey: boolean;
  available: boolean;
  keyEnv?: string;
  keyUrl?: string;
  models: AiModelInfo[];
  defaultModel: string;
}

export interface AiReply {
  text: string;
  provider: string;
  model?: string;
  online?: boolean;
  suggestion?: string;
  warning?: string;
}
