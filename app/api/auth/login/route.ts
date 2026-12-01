import { NextResponse } from "next/server";
import { createSessionToken, sessionCookieName, sessionCookieOptions, verifyPassword } from "@/lib/auth";
import { findUserByEmail } from "@/lib/store";
import { publicUserFromRecord } from "@/lib/public";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";
    if (!email || !password) return NextResponse.json({ error: "E-mail et mot de passe requis." }, { status: 400 });

    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: "Identifiants incorrects." }, { status: 401 });
    }

    const response = NextResponse.json({ user: publicUserFromRecord(user) });
    response.cookies.set(sessionCookieName, createSessionToken(String((user as { id?: string }).id ?? user._id)), sessionCookieOptions());
    return response;
  } catch {
    return NextResponse.json({ error: "Connexion impossible." }, { status: 500 });
  }
}
