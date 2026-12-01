import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { deleteSession, getSession } from "@/lib/store";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  const { id } = await context.params;
  const session = await getSession(id, user.id);
  if (!session) return NextResponse.json({ error: "Séance introuvable." }, { status: 404 });
  return NextResponse.json({ session });
}

export async function DELETE(_request: Request, context: Context) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  const { id } = await context.params;
  const ok = await deleteSession(id, user.id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
