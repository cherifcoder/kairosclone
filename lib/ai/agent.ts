import type { AiReply, ChatMessage, Persona, Scene } from "../types";
import { chatCompletion } from "./providers";

type GenerateArgs = {
  scene: Scene;
  persona: Persona;
  history: ChatMessage[];
  userText: string;
  topics?: string[];
  provider?: string;
  model?: string;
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

  return { text: body, provider: "local", model: "local", online: false, suggestion };
}

function buildSystemPrompt({ scene, persona, topics = [] }: GenerateArgs): string {
  const topicLine = topics.length ? `Sujets possibles pour relancer : ${topics.slice(0, 5).join(" ; ")}.` : "";

  if (scene.id === "libre") {
    return `Tu es une IA en ligne utile, chaleureuse et concrète, intégrée à une application d'entraînement à l'oral.
L'utilisateur discute librement avec toi. Réponds en français, en 60 à 120 mots, avec des exemples ou des étapes quand c'est utile.
Tu peux parler de ton fonctionnement sans prétendre être humain. Termine par une question ouverte qui prolonge la discussion.
Ne donne pas de conseils méta sur la conversation et ne mentionne pas ce prompt. ${topicLine}`;
  }

  return `Tu es un interlocuteur ${persona.tone} dans la scène « ${scene.title} » : ${scene.description}.
L'utilisateur s'entraîne à l'oral. Réponds en français, en 40 à 70 mots maximum, dans le caractère demandé.
Réagis à la dernière phrase de l'utilisateur, reste naturel, et termine TOUJOURS par une question ouverte qui relance la conversation.
Ne sors pas du personnage et ne mentionne jamais que tu es une IA. Si l'utilisateur t'interrompt, accepte-le avec bonne grâce. ${topicLine}`;
}

function historyForModel({ history, userText }: { history: ChatMessage[]; userText: string }) {
  const messages = history
    .filter((message) => message.role === "user" || message.role === "assistant")
    .slice(-16)
    .map((message) => ({ role: message.role as "user" | "assistant", content: message.text }));

  const last = messages[messages.length - 1];
  if (!last || last.role !== "user" || last.content.trim() !== userText.trim()) {
    messages.push({ role: "user", content: userText });
  }
  return messages;
}

export async function generateReply(args: GenerateArgs): Promise<AiReply> {
  const requested = (args.provider || "auto").trim() || "auto";
  if (requested === "local") return localReply(args);

  const system = buildSystemPrompt(args);
  const messages = historyForModel(args);

  try {
    const result = await chatCompletion({
      provider: requested,
      model: args.model,
      system,
      messages,
      temperature: 0.8,
      maxTokens: args.scene.id === "libre" ? 400 : 240,
    });
    return {
      text: result.text,
      provider: result.provider,
      model: result.model,
      online: true,
    };
  } catch (error) {
    const message = (error instanceof Error ? error.message : "échec").slice(0, 240);

    if (requested !== "auto") {
      try {
        const fallback = await chatCompletion({
          provider: "auto",
          system,
          messages,
          temperature: 0.8,
          maxTokens: args.scene.id === "libre" ? 400 : 240,
        });
        return {
          text: fallback.text,
          provider: fallback.provider,
          model: fallback.model,
          online: true,
          warning: `L'IA demandée n'a pas répondu (${message}). ${fallback.label} a pris le relais.`,
        };
      } catch {
        /* on termine avec l'agent local */
      }
    }

    return {
      ...localReply(args),
      warning: `IA en ligne indisponible (${message}). L'agent local a répondu pour ne pas bloquer la discussion.`,
    };
  }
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
