import { NextResponse } from "next/server";
import { normalizeSelection } from "@/lib/ai/providers";
import { getSessionUser } from "@/lib/auth";
import { catalog } from "@/lib/seed";
import { createConversation, listConversations } from "@/lib/store";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  return NextResponse.json({ conversations: await listConversations(user.id) });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });

  try {
    const body = (await request.json()) as {
      sceneId?: string;
      personaId?: string;
      topicId?: string;
      aiProvider?: string;
      aiModel?: string;
    };
    const scene = catalog.scenes.find((s) => s.id === body.sceneId) || catalog.scenes[0];
    const persona = catalog.personas.find((p) => p.id === body.personaId) || catalog.personas[0];
    const topic = catalog.themes.find((t) => t.id === body.topicId);
    const ai = normalizeSelection(body.aiProvider, body.aiModel);

    const conversation = await createConversation({
      userId: user.id,
      sceneId: scene.id,
      personaId: persona.id,
      topicId: topic?.id,
      aiProvider: ai.provider,
      aiModel: ai.model,
      status: "active",
      startedAt: new Date().toISOString(),
      messages: [
        {
          role: "assistant",
          text: topic ? `${scene.starter} Parlons de « ${topic.title} ».` : scene.starter,
          at: new Date().toISOString(),
        },
      ],
    });
    return NextResponse.json({ conversation }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Conversation impossible." }, { status: 500 });
  }
}
