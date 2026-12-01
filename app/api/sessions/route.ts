import { NextResponse } from "next/server";
import { analyzePractice } from "@/lib/ai/feedback";
import { getSessionUser } from "@/lib/auth";
import { createSession, listSessions, updateUser } from "@/lib/store";
import type { SessionMetrics, PracticeSession } from "@/lib/types";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });
  return NextResponse.json({ sessions: await listSessions(user.id) });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });

  try {
    const body = (await request.json()) as {
      title?: string;
      mode?: PracticeSession["mode"];
      topicId?: string;
      transcript?: string;
      durationMs?: number;
      segments?: SessionMetrics["segments"];
      averageVolume?: number;
      averagePitch?: number;
      goal?: string;
      audioDataUrl?: string;
    };

    const durationMs = Math.min(Math.max(Number(body.durationMs) || 0, 0), 20 * 60 * 1000);
    const transcript = (body.transcript || "").slice(0, 8000);
    const analysis = analyzePractice({
      transcript,
      durationMs,
      goal: body.goal,
      segments: Array.isArray(body.segments) ? body.segments.slice(0, 600) : [],
      averageVolume: body.averageVolume,
      averagePitch: body.averagePitch,
    });

    const audioDataUrl =
      user.audioRetention && typeof body.audioDataUrl === "string" && body.audioDataUrl.length < 3_000_000
        ? body.audioDataUrl
        : undefined;

    const session = await createSession({
      userId: user.id,
      title: (body.title || "Séance libre").slice(0, 80),
      mode: body.mode || "libre",
      topicId: body.topicId,
      transcript,
      metrics: analysis.metrics,
      score: analysis.score,
      feedback: analysis.feedback,
      audioDataUrl,
      createdAt: new Date().toISOString(),
    });

    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    let streak = user.streak || 0;
    if (user.lastPracticeDate !== today) {
      streak = user.lastPracticeDate === yesterday ? streak + 1 : 1;
    }
    await updateUser(user.id, { streak, lastPracticeDate: today } as Partial<import("@/lib/types").User>);

    return NextResponse.json({ session }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Enregistrement impossible." }, { status: 500 });
  }
}
