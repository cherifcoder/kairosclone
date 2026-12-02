import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { defaultSelection, listProviders, transcriptionStatus } from "@/lib/ai/providers";

export const runtime = "nodejs";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });

  return NextResponse.json({
    providers: listProviders(),
    defaults: defaultSelection(),
    transcription: transcriptionStatus(),
  });
}
