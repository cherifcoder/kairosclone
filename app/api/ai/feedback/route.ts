import { NextResponse } from "next/server";
import { analyzePractice } from "@/lib/ai/feedback";
import { getSessionUser } from "@/lib/auth";
import type { SessionMetrics } from "@/lib/types";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Connexion requise." }, { status: 401 });

  const body = (await request.json()) as {
    transcript?: string;
    durationMs?: number;
    goal?: string;
    segments?: SessionMetrics["segments"];
    averageVolume?: number;
    averagePitch?: number;
  };
  const result = analyzePractice({
    transcript: (body.transcript || "").slice(0, 8000),
    durationMs: Math.min(Number(body.durationMs) || 0, 20 * 60 * 1000),
    goal: body.goal,
    segments: Array.isArray(body.segments) ? body.segments.slice(0, 600) : [],
    averageVolume: body.averageVolume,
    averagePitch: body.averagePitch,
  });
  return NextResponse.json(result);
}
