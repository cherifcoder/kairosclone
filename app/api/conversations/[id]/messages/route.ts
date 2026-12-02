import { NextResponse } from "next/server";
import { generateReply, makeDebrief } from "@/lib/ai/agent";
import { normalizeSelection } from "@/lib/ai/providers";
import { getSessionUser } from "@/lib/auth";
import { catalog } from "@/lib/seed";
import { getCatalog, getConversation, updateConversation } from "@/lib/store";
import type { ChatMessage, Conversation } from "@/lib/types";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });

  const { id } = await context.params;
  const conversation = await getConversation(id, user.id);
  if (!conversation) return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });

  try {
    const body = (await request.json()) as {
      text?: string;
      interrupt?: boolean;
      finish?: boolean;
      provider?: string;
      model?: string;
    };
    const at = new Date().toISOString();
    const messages: ChatMessage[] = [...conversation.messages];

    const text = (body.text || "").trim().slice(0, 1200);
    if (body.interrupt) {
      messages.push({ role: "assistant", text: "D'accord, je m'arrête là. À vous de parler.", at });
    } else if (text) {
      messages.push({ role: "user", text, at });
      const fullCatalog = await getCatalog();
      const safeCatalog = fullCatalog.scenes?.length ? fullCatalog : catalog;
      const scene = safeCatalog.scenes.find((s) => s.id === conversation.sceneId) || catalog.scenes[0];
      const persona = safeCatalog.personas.find((p) => p.id === conversation.personaId) || catalog.personas[0];
      const topics = safeCatalog.themes.find((t) => t.id === conversation.topicId)?.prompts || user.topics;
      const providerChanged = Boolean(body.provider && body.provider !== conversation.aiProvider);
      const selection = normalizeSelection(
        body.provider || conversation.aiProvider,
        providerChanged ? body.model : body.model ?? conversation.aiModel,
      );
      const reply = await generateReply({
        scene,
        persona,
        history: messages,
        userText: text,
        topics,
        provider: selection.provider,
        model: selection.model || undefined,
      });
      messages.push({ role: "assistant", text: reply.text, at: new Date().toISOString() });

      const patch: Partial<Conversation> = {
        messages,
        aiProvider: selection.provider,
        aiModel: selection.model,
      };
      return NextResponse.json({
        conversation: await updateConversation(id, user.id, patch),
        suggestion: reply.suggestion,
        provider: reply.provider,
        model: reply.model,
        online: reply.online,
        warning: reply.warning,
      });
    }

    if (body.finish || conversation.status === "finished") {
      const fillers = messages
        .filter((m) => m.role === "user")
        .flatMap((m) => m.text.toLowerCase().match(/\b(euh|du coup|en fait|alors|hm)\b/g) || []);
      const updated = await updateConversation(id, user.id, {
        messages,
        status: "finished",
        endedAt: at,
        debrief: makeDebrief(messages, fillers),
      });
      return NextResponse.json({ conversation: updated });
    }

    return NextResponse.json({ conversation: await updateConversation(id, user.id, { messages }) });
  } catch {
    return NextResponse.json({ error: "Échange impossible." }, { status: 500 });
  }
}
