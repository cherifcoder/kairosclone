import type { PublicUser, User } from "./types";

export function publicUserFromRecord(user: User & { _id?: unknown; id?: string }): PublicUser {
  return {
    id: String(user.id ?? user._id),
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
