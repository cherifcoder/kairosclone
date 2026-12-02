import type { AiModelInfo, AiProviderInfo } from "../types";

export type ChatRole = "system" | "user" | "assistant";

export type ChatMessageInput = {
  role: ChatRole;
  content: string;
};

type ProviderRuntime = AiProviderInfo & {
  baseUrl: string;
  apiKey?: string;
  extraHeaders: Record<string, string>;
};

export type ChatResult = {
  text: string;
  provider: string;
  model: string;
  label: string;
  online: boolean;
  latencyMs: number;
};

export type TranscriptionStatus = {
  available: boolean;
  provider: string | null;
  model?: string;
  hint?: string;
};

export class AiError extends Error {
  provider: string;
  status?: number;

  constructor(message: string, provider: string, status?: number) {
    super(message);
    this.name = "AiError";
    this.provider = provider;
    this.status = status;
  }
}

function envValue(...names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name];
    if (value && value.trim()) return value.trim();
  }
  return undefined;
}

function model(id: string, label: string, free = true, note?: string): AiModelInfo {
  return { id, label, free, note };
}

function buildProviders(): ProviderRuntime[] {
  const groqKey = envValue("GROQ_API_KEY");
  const openrouterKey = envValue("OPENROUTER_API_KEY");
  const geminiKey = envValue("GEMINI_API_KEY", "GOOGLE_API_KEY");
  const mistralKey = envValue("MISTRAL_API_KEY");
  const cerebrasKey = envValue("CEREBRAS_API_KEY");
  const customKey = envValue("AI_API_KEY");
  const customBase = (envValue("AI_BASE_URL") || "https://api.openai.com/v1").replace(/\/$/, "");
  const customModel = envValue("AI_MODEL") || "gpt-4o-mini";

  return [
    {
      id: "auto",
      label: "Auto — meilleure IA gratuite",
      description:
        "Essaie les IA configurées avec une clé, puis l'IA gratuite Pollinations (sans clé). Si aucune ne répond, l'agent local prend le relais.",
      online: true,
      free: true,
      requiresKey: false,
      available: true,
      models: [],
      defaultModel: "",
      baseUrl: "",
      extraHeaders: {},
    },
    {
      id: "pollinations",
      label: "Pollinations — gratuite, sans clé",
      description:
        "IA en ligne gratuite, utilisable immédiatement sans inscription. Peut être limitée en débit ; le mode Auto bascule alors vers une autre IA.",
      online: true,
      free: true,
      requiresKey: false,
      available: true,
      keyEnv: "POLLINATIONS_API_KEY",
      keyUrl: "https://pollinations.ai",
      models: [
        model("openai-fast", "OpenAI Fast (gratuit)"),
        model("openai", "OpenAI (alias)"),
      ],
      defaultModel: "openai-fast",
      baseUrl: "https://text.pollinations.ai/openai",
      apiKey: envValue("POLLINATIONS_API_KEY"),
      extraHeaders: {},
    },
    {
      id: "openrouter",
      label: "OpenRouter — modèles gratuits",
      description:
        "Passerelle vers de nombreux modèles. Le routeur « openrouter/free » choisit automatiquement un modèle gratuit disponible.",
      online: true,
      free: true,
      requiresKey: true,
      available: Boolean(openrouterKey),
      keyEnv: "OPENROUTER_API_KEY",
      keyUrl: "https://openrouter.ai/keys",
      models: [
        model("openrouter/free", "Routeur gratuit (auto)"),
        model("google/gemma-4-31b-it:free", "Google Gemma 4 31B"),
        model("nvidia/nemotron-3.5-lightning:free", "NVIDIA Nemotron 3.5 Lightning"),
        model("baidu/ernie-5.5-flash-preview:free", "Baidu ERNIE 5.5 Flash"),
        model("liquid/lfm-3-1.7b:free", "Liquid LFM3 1.7B"),
        model("recursive/flint-v1.0:free", "Recursive Flint"),
      ],
      defaultModel: "openrouter/free",
      baseUrl: "https://openrouter.ai/api/v1",
      apiKey: openrouterKey,
      extraHeaders: {
        "HTTP-Referer": envValue("APP_URL") || "https://kairosclone.local",
        "X-Title": "Kairos Clone",
      },
    },
    {
      id: "groq",
      label: "Groq — rapide et gratuit",
      description:
        "Inférence très rapide sur les modèles Llama et GPT-OSS. Un compte gratuit Groq suffit pour obtenir une clé.",
      online: true,
      free: true,
      requiresKey: true,
      available: Boolean(groqKey),
      keyEnv: "GROQ_API_KEY",
      keyUrl: "https://console.groq.com/keys",
      models: [
        model("llama-3.3-70b-versatile", "Llama 3.3 70B"),
        model("llama-3.1-8b-instant", "Llama 3.1 8B Instant"),
        model("openai/gpt-oss-120b", "GPT-OSS 120B"),
        model("openai/gpt-oss-20b", "GPT-OSS 20B"),
        model("meta-llama/llama-4-scout-17b-16e-instruct", "Llama 4 Scout"),
        model("qwen/qwen3-32b", "Qwen 3 32B"),
      ],
      defaultModel: envValue("GROQ_MODEL") || "llama-3.3-70b-versatile",
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: groqKey,
      extraHeaders: {},
    },
    {
      id: "gemini",
      label: "Google Gemini — palier gratuit",
      description:
        "Modèles Gemini via l'API Google AI Studio, avec un palier gratuit. La clé se crée en quelques secondes.",
      online: true,
      free: true,
      requiresKey: true,
      available: Boolean(geminiKey),
      keyEnv: "GEMINI_API_KEY",
      keyUrl: "https://aistudio.google.com/apikey",
      models: [
        model("gemini-2.5-flash", "Gemini 2.5 Flash"),
        model("gemini-2.5-flash-lite", "Gemini 2.5 Flash Lite"),
        model("gemini-2.0-flash", "Gemini 2.0 Flash"),
      ],
      defaultModel: envValue("GEMINI_MODEL") || "gemini-2.5-flash",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: geminiKey,
      extraHeaders: {},
    },
    {
      id: "mistral",
      label: "Mistral — palier gratuit",
      description:
        "Modèles Mistral via La Plateforme. Un palier gratuit permet de tester les modèles Small et Nemo.",
      online: true,
      free: true,
      requiresKey: true,
      available: Boolean(mistralKey),
      keyEnv: "MISTRAL_API_KEY",
      keyUrl: "https://console.mistral.ai/api-keys",
      models: [
        model("mistral-small-latest", "Mistral Small"),
        model("open-mistral-nemo", "Mistral Nemo"),
        model("ministral-8b-latest", "Ministral 8B"),
      ],
      defaultModel: envValue("MISTRAL_MODEL") || "mistral-small-latest",
      baseUrl: "https://api.mistral.ai/v1",
      apiKey: mistralKey,
      extraHeaders: {},
    },
    {
      id: "cerebras",
      label: "Cerebras — palier gratuit",
      description:
        "Modèles ouverts exécutés sur l'infrastructure Cerebras. Le palier gratuit convient aux essais et aux projets personnels.",
      online: true,
      free: true,
      requiresKey: true,
      available: Boolean(cerebrasKey),
      keyEnv: "CEREBRAS_API_KEY",
      keyUrl: "https://cloud.cerebras.ai",
      models: [
        model("llama-3.3-70b", "Llama 3.3 70B"),
        model("llama3.1-8b", "Llama 3.1 8B"),
        model("qwen-3-32b", "Qwen 3 32B"),
        model("gpt-oss-120b", "GPT-OSS 120B"),
      ],
      defaultModel: envValue("CEREBRAS_MODEL") || "llama-3.3-70b",
      baseUrl: "https://api.cerebras.ai/v1",
      apiKey: cerebrasKey,
      extraHeaders: {},
    },
    {
      id: "custom",
      label: "Compatible OpenAI — personnalisé",
      description:
        "Branchez n'importe quelle API compatible OpenAI (serveur local, autre fournisseur, passerelle d'entreprise).",
      online: true,
      free: false,
      requiresKey: true,
      available: Boolean(customKey),
      keyEnv: "AI_API_KEY",
      keyUrl: "https://platform.openai.com/api-keys",
      models: [model(customModel, customModel, false), model("gpt-4o-mini", "GPT-4o mini", false)],
      defaultModel: customModel,
      baseUrl: customBase,
      apiKey: customKey,
      extraHeaders: {},
    },
    {
      id: "local",
      label: "Agent local — hors ligne",
      description:
        "Réponses préprogrammées, sans Internet ni clé. Utile pour tester l'interface ou si toutes les IA en ligne sont indisponibles.",
      online: false,
      free: true,
      requiresKey: false,
      available: true,
      models: [model("local", "Agent local")],
      defaultModel: "local",
      baseUrl: "",
      extraHeaders: {},
    },
  ];
}

export function listProviders(): AiProviderInfo[] {
  return buildProviders().map((provider) => {
    const { baseUrl, apiKey, extraHeaders, ...info } = provider;
    void baseUrl;
    void apiKey;
    void extraHeaders;
    return info;
  });
}

export function normalizeSelection(providerId?: string, modelId?: string): { provider: string; model: string } {
  const providers = buildProviders();
  const provider = providers.find((item) => item.id === providerId) || providers[0];
  if (provider.id === "auto" || provider.id === "local") return { provider: provider.id, model: "" };
  const cleanModel = (modelId || "").trim().slice(0, 140);
  return { provider: provider.id, model: cleanModel || provider.defaultModel };
}

export function defaultSelection(): { provider: string; model: string } {
  return normalizeSelection(envValue("AI_DEFAULT_PROVIDER") || "auto", envValue("AI_DEFAULT_MODEL"));
}

function endpointFor(provider: ProviderRuntime): string {
  const base = provider.baseUrl.replace(/\/$/, "");
  return base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
}

function extractText(payload: any): string {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : part?.text || ""))
      .join("")
      .trim();
  }
  return "";
}

async function requestChat(
  provider: ProviderRuntime,
  modelId: string,
  args: {
    system?: string;
    messages: ChatMessageInput[];
    temperature?: number;
    maxTokens?: number;
    timeoutMs?: number;
  },
): Promise<string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...provider.extraHeaders,
  };
  if (provider.apiKey) headers.Authorization = `Bearer ${provider.apiKey}`;

  const messages: ChatMessageInput[] = [
    ...(args.system ? [{ role: "system" as const, content: args.system }] : []),
    ...args.messages,
  ];

  let response: Response;
  try {
    response = await fetch(endpointFor(provider), {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: modelId,
        messages,
        temperature: args.temperature ?? 0.8,
        max_tokens: args.maxTokens ?? 260,
        stream: false,
      }),
      signal: AbortSignal.timeout(args.timeoutMs ?? 15000),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const message = name === "TimeoutError" || name === "AbortError" ? "délai dépassé" : "connexion impossible";
    throw new AiError(message, provider.id);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    let message = detail.slice(0, 260).replace(/\s+/g, " ").trim();
    try {
      const parsed = JSON.parse(detail);
      message = parsed?.error?.message || parsed?.message || message;
    } catch {
      /* la réponse n'est pas du JSON */
    }
    throw new AiError(`HTTP ${response.status}${message ? ` — ${message}` : ""}`, provider.id, response.status);
  }

  const payload = await response.json().catch(() => null);
  const text = extractText(payload);
  if (!text) throw new AiError("réponse vide", provider.id);
  return text.slice(0, 6000);
}

export async function chatCompletion(args: {
  provider?: string;
  model?: string;
  system?: string;
  messages: ChatMessageInput[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<ChatResult> {
  const requested = (args.provider || "auto").trim() || "auto";
  if (requested === "local") {
    throw new AiError("L'agent local ne passe pas par Internet.", "local");
  }

  const providers = buildProviders();
  const onlineProviders = providers.filter((provider) => provider.online && provider.id !== "auto");
  let candidates: ProviderRuntime[];

  if (requested === "auto") {
    const configured = onlineProviders.filter((provider) => provider.id !== "pollinations" && provider.available);
    const freeOnline = onlineProviders.filter((provider) => provider.id === "pollinations");
    candidates = [...configured, ...freeOnline];
  } else {
    candidates = onlineProviders.filter((provider) => provider.id === requested);
  }

  if (!candidates.length) {
    throw new AiError(`Fournisseur « ${requested} » inconnu.`, requested);
  }

  const errors: string[] = [];
  for (const provider of candidates) {
    if (!provider.available) {
      errors.push(`${provider.label} : clé ${provider.keyEnv || "API"} manquante`);
      if (requested !== "auto") break;
      continue;
    }

    const modelId = requested === "auto" ? provider.defaultModel : args.model || provider.defaultModel;
    const started = Date.now();
    try {
      const text = await requestChat(provider, modelId, {
        ...args,
        timeoutMs: args.timeoutMs ?? (requested === "auto" ? 12000 : 30000),
      });
      return {
        text,
        provider: provider.id,
        model: modelId,
        label: provider.label,
        online: true,
        latencyMs: Date.now() - started,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "échec";
      errors.push(`${provider.label} : ${message}`);
      if (requested !== "auto") break;
    }
  }

  throw new AiError(errors.join(" · ") || "Aucune IA en ligne n'a répondu.", requested);
}

function transcriptionConfig(): { provider: string; baseUrl: string; apiKey: string; model: string } | null {
  const groqKey = envValue("GROQ_API_KEY");
  if (groqKey) {
    return {
      provider: "groq",
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: groqKey,
      model: envValue("GROQ_TRANSCRIBE_MODEL") || "whisper-large-v3-turbo",
    };
  }

  const openaiKey = envValue("OPENAI_API_KEY");
  if (openaiKey) {
    return {
      provider: "openai",
      baseUrl: "https://api.openai.com/v1",
      apiKey: openaiKey,
      model: envValue("OPENAI_TRANSCRIBE_MODEL") || "whisper-1",
    };
  }

  const customKey = envValue("AI_API_KEY");
  const customModel = envValue("AI_TRANSCRIBE_MODEL");
  if (customKey && customModel) {
    return {
      provider: "custom",
      baseUrl: (envValue("AI_BASE_URL") || "https://api.openai.com/v1").replace(/\/$/, ""),
      apiKey: customKey,
      model: customModel,
    };
  }

  return null;
}

export function transcriptionStatus(): TranscriptionStatus {
  const config = transcriptionConfig();
  if (config) return { available: true, provider: config.provider, model: config.model };
  return {
    available: false,
    provider: null,
    hint: "Ajoutez GROQ_API_KEY (gratuit) dans .env.local pour activer la transcription IA de secours.",
  };
}

export async function transcribeAudio(file: File): Promise<{ text: string; provider: string; model: string }> {
  const config = transcriptionConfig();
  if (!config) {
    throw new AiError(
      "Transcription IA non configurée. Ajoutez GROQ_API_KEY dans .env.local, ou utilisez Chrome/Edge avec la dictée du navigateur.",
      "transcription",
    );
  }

  const form = new FormData();
  form.append("file", file, file.name || "dictee.webm");
  form.append("model", config.model);
  form.append("language", "fr");
  form.append("response_format", "json");
  form.append("temperature", "0");

  let response: Response;
  try {
    response = await fetch(`${config.baseUrl.replace(/\/$/, "")}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}` },
      body: form,
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw new AiError("Le service de transcription est injoignable.", config.provider);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new AiError(`Transcription impossible (HTTP ${response.status}). ${detail.slice(0, 160)}`, config.provider, response.status);
  }

  const payload = (await response.json().catch(() => null)) as { text?: string } | null;
  const text = typeof payload?.text === "string" ? payload.text.trim() : "";
  if (!text) throw new AiError("Aucune parole détectée dans l'enregistrement.", config.provider);
  return { text, provider: config.provider, model: config.model };
}
