import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { transcribeAudio } from "@/lib/ai/providers";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 12 * 1024 * 1024;

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Envoi audio invalide." }, { status: 400 });
  }

  const file = form.get("audio");
  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "Fichier audio manquant." }, { status: 400 });
  }

  const audio = file as File;
  if (audio.size > MAX_BYTES) {
    return NextResponse.json({ error: "Enregistrement trop long (max 12 Mo)." }, { status: 413 });
  }

  try {
    const result = await transcribeAudio(audio);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Transcription impossible." },
      { status: 502 },
    );
  }
}
