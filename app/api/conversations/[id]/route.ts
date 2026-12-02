import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getConversation } from "@/lib/store";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });

  const { id } = await context.params;
  const conversation = await getConversation(id, user.id);
  if (!conversation) return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });

  return NextResponse.json({ conversation });
}
