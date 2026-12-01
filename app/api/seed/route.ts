import { NextResponse } from "next/server";
import { seedCatalog } from "@/lib/store";

export async function POST(request: Request) {
  const secret = process.env.SEED_SECRET;
  const provided = request.headers.get("x-seed-secret");
  if (!secret || provided !== secret) {
    return NextResponse.json({ error: "Secret invalide." }, { status: 401 });
  }
  return NextResponse.json(await seedCatalog());
}
