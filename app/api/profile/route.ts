import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { updateUser, deleteUser } from "@/lib/store";
import type { User } from "@/lib/types";

export async function PATCH(request: Request) {
  const current = await getSessionUser();
  if (!current) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });

  const body = (await request.json()) as Partial<User>;
  const patch: Partial<User> = {};
  if (typeof body.name === "string" && body.name.trim().length >= 2) patch.name = body.name.trim();
  if (["débutant", "intermédiaire", "avancé"].includes(body.level || "")) patch.level = body.level;
  if (Array.isArray(body.goals)) patch.goals = body.goals.slice(0, 12);
  if (Array.isArray(body.topics)) patch.topics = body.topics.slice(0, 24);
  if (typeof body.audioRetention === "boolean") patch.audioRetention = body.audioRetention;

  const updated = await updateUser(current.id, patch);
  return NextResponse.json({ user: updated });
}

export async function DELETE() {
  const current = await getSessionUser();
  if (!current) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  await deleteUser(current.id);
  const response = NextResponse.json({ ok: true });
  response.cookies.set("kairos_session", "", { path: "/", maxAge: 0 });
  return response;
}
