import type { AiReply, ChatMessage, Persona, Scene } from "../types";

type GenerateArgs = {
  scene: Scene;
  persona: Persona;
  history: ChatMessage[];
  userText: string;
  topics?: string[];
};

const FILLERS = /\b(euh|em|hm|mm|du coup|en fait|alors|bon|quand même|je veux dire)\b/gi;

function localReply({ scene, persona, history, userText, topics = [] }: GenerateArgs): AiReply {
  const text = userText.trim();
  const words = text.split(/\s+/).filter(Boolean);
  const assistantCount = history.filter((m) => m.role === "assistant").length;
  const question = scene.questions[assistantCount % scene.questions.length];
  const topic = topics[assistantCount % Math.max(topics.length, 1)] || scene.title.toLowerCase();
  const fillers = text.match(FILLERS) || [];

  const openers: Record<string, string[]> = {
    bienveillant: ["Merci, c'est intéressant.", "Je vous écoute avec attention.", "Prenez votre temps, je suis là."],
    exigeant: ["Soit précis.", "Il me faut des faits, pas des généralités.", "Va droit au but."],
    curieux: ["Oh, dis-moi encore !", "C'est curieux, creusons un peu.", "Je veux en savoir plus."],
    direct: ["Bon.", "Ok.", "Court."],
    timide: ["Euh… pardon, je…", "Je suis un peu gêné mais…", "Si je comprends bien…"],
  };
  const opener = (openers[persona.id] || openers.bienveillant)[assistantCount % 3];

  let body: string;
  let suggestion: string | undefined;

  if (!text) {
    body = `Je vous écoute. ${question}`;
    suggestion = "Commencez par une phrase courte et complète.";
  } else if (/[?]/.test(text) || /^(qui|quoi|comment|pourquoi|quand|où|est-ce|peux-tu|pouvez-vous)/i.test(text)) {
    body = `${opener} Sur « ${topic} », je dirais que l'essentiel est de rester simple et concret. ${question}`;
    suggestion = "Répondez d'abord, puis posez une question précise.";
  } else if (words.length < 4 || text.length < 18) {
    body = `${opener} Pouvez-vous développer ? Donnez un exemple, même petit. ${question}`;
    suggestion = "Une réponse développée fait 2 à 3 phrases.";
  } else if (fillers.length) {
    body = `${opener} J'ai entendu ${fillers.length} mot${fillers.length > 1 ? "s" : ""} de remplissage. Remplacez-les par une pause. ${question}`;
    suggestion = "Une pause vaut mieux qu'un « euh » : elle donne du poids à votre propos.";
  } else {
    const anchor = words.slice(0, 4).join(" ");
    body = `${opener} Quand vous dites « ${anchor}… », je perçois une idée claire. ${question}`;
    suggestion = "Continuez sur votre lancée en gardant le même rythme.";
  }

  return { text: body, provider: "local", suggestion };
}

async function externalReply(args: GenerateArgs): Promise<AiReply | null> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) return null;

  const baseUrl = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL || "gpt-4o-mini";
  const transcript = args.history
    .slice(-12)
    .map((m) => `${m.role === "user" ? "Utilisateur" : "Interlocuteur"}: ${m.text}`)
    .join("\n");

  const system = `Tu es un interlocuteur ${args.persona.tone} dans la scène « ${args.scene.title} » : ${args.scene.description}.
Réponds en français, en 40 à 70 mots maximum, dans le caractère demandé.
Réagis à la dernière phrase de l'utilisateur, reste naturel, et termine TOUJOURS par une question ouverte qui relance la conversation.
Ne mentionne jamais que tu es une IA. Si l'utilisateur t'interrompt, accepte-le avec bonne grâce.`;

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0.8,
        max_tokens: 180,
        messages: [
          { role: "system", content: system },
          { role: "user", content: `${transcript}\nUtilisateur: ${args.userText}` },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) return null;
    return { text: content, provider: "external" };
  } catch {
    return null;
  }
}

export async function generateReply(args: GenerateArgs): Promise<AiReply> {
  const external = await externalReply(args);
  return external || localReply(args);
}

export function makeDebrief(messages: ChatMessage[], fillers: string[]): string[] {
  const userMessages = messages.filter((m) => m.role === "user");
  const words = userMessages.reduce((sum, m) => sum + m.text.split(/\s+/).filter(Boolean).length, 0);
  const avg = userMessages.length ? Math.round(words / userMessages.length) : 0;
  const advice: string[] = [
    `Vous avez pris la parole ${userMessages.length} fois, pour environ ${words} mots (${avg} mots par intervention).`,
    fillers.length
      ? `J'ai relevé ${fillers.length} hésitation${fillers.length > 1 ? "s" : ""}. Essayez une pause silencieuse à la place.`
      : "Aucune hésitation relevée dans cette conversation : c'est un bon réflexe à garder.",
  ];
  if (avg < 12) advice.push("Vos interventions étaient courtes : ajoutez un exemple concret pour convaincre.");
  else advice.push("Vos interventions étaient bien développées : travaillez maintenant la variété du rythme.");
  advice.push("Prochaine étape : refaites la même scène avec un autre caractère d'interlocuteur.");
  return advice;
}
