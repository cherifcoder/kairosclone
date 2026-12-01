import { NextResponse } from "next/server";
import { createSessionToken, hashPassword, sessionCookieName, sessionCookieOptions } from "@/lib/auth";
import { createUser, findUserByEmail } from "@/lib/store";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { name?: string; email?: string; password?: string; level?: string; topics?: string[] };
    const name = (body.name || "").trim();
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (name.length < 2) return NextResponse.json({ error: "Le nom doit contenir au moins 2 caractères." }, { status: 400 });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "Adresse e-mail invalide." }, { status: 400 });
    if (password.length < 8) return NextResponse.json({ error: "Le mot de passe doit contenir au moins 8 caractères." }, { status: 400 });

    if (await findUserByEmail(email)) {
      return NextResponse.json({ error: "Un compte existe déjà avec cette adresse." }, { status: 409 });
    }

    const user = await createUser({
      name,
      email,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
      level: (["débutant", "intermédiaire", "avancé"].includes(body.level || "") ? body.level : "débutant") as "débutant" | "intermédiaire" | "avancé",
      goals: [],
      topics: Array.isArray(body.topics) ? body.topics.slice(0, 24) : [],
      audioRetention: false,
      streak: 0,
    });

    const response = NextResponse.json({ user }, { status: 201 });
    response.cookies.set(sessionCookieName, createSessionToken(user.id), sessionCookieOptions());
    return response;
  } catch {
    return NextResponse.json({ error: "Impossible de créer le compte." }, { status: 500 });
  }
}
