import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { hasMongoConfig } from "@/lib/mongodb";

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({ user, online: hasMongoConfig() });
}
