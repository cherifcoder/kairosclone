import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { findUserById } from "./store";
import type { PublicUser, User } from "./types";

const COOKIE_NAME = "kairos_session";
const SESSION_DAYS = 30;

function secret(): string {
  return process.env.SESSION_SECRET || "kairosclone-development-secret-change-me";
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expected] = stored.split(":");
  if (!salt || !expected) return false;
  const actual = scryptSync(password, salt, 64);
  const expectedBuffer = Buffer.from(expected, "hex");
  if (actual.length !== expectedBuffer.length) return false;
  return timingSafeEqual(actual, expectedBuffer);
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createSessionToken(userId: string): string {
  const body = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000 }),
  ).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = sign(body);
  if (signature.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { uid?: string; exp?: number };
    if (!parsed.uid || typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

export const sessionCookieName = COOKIE_NAME;

export async function getSessionUser(): Promise<PublicUser | null> {
  const jar = await cookies();
  const id = verifySessionToken(jar.get(COOKIE_NAME)?.value);
  if (!id) return null;
  const user = await findUserById(id);
  if (!user) return null;
  return {
    id: String((user as User & { id?: string }).id ?? user._id),
    email: user.email,
    name: user.name,
    level: user.level,
    goals: user.goals || [],
    topics: user.topics || [],
    audioRetention: Boolean(user.audioRetention),
    streak: user.streak || 0,
    createdAt: user.createdAt,
    lastPracticeDate: user.lastPracticeDate,
  };
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}
