import { ObjectId, type Collection } from "mongodb";
import { getDb } from "./mongodb";
import { catalog } from "./seed";
import { publicUserFromRecord } from "./public";
import type { Catalog, Conversation, PracticeSession, PublicUser, User } from "./types";

type MemoryStore = {
  users: Array<User & { _id: string }>;
  sessions: Array<PracticeSession & { _id: string }>;
  conversations: Array<Conversation & { _id: string }>;
};

const globalForStore = globalThis as unknown as { __kairosStore?: MemoryStore };

export const memory: MemoryStore =
  globalForStore.__kairosStore ??
  (globalForStore.__kairosStore = { users: [], sessions: [], conversations: [] });

function newId(): string {
  return new ObjectId().toHexString();
}

function stringifyId(doc: any): any {
  if (!doc) return doc;
  const { _id, ...rest } = doc;
  return { ...rest, id: String(_id) };
}

async function col(name: string): Promise<Collection<any> | null> {
  const db = await getDb();
  return db ? db.collection(name) : null;
}

/* ---------------- Users ---------------- */

export async function findUserByEmail(email: string): Promise<any | null> {
  const normalized = email.trim().toLowerCase();
  const collection = await col("users");
  if (collection) return stringifyId(await collection.findOne({ email: normalized }));
  return memory.users.find((u) => u.email === normalized) || null;
}

export async function findUserById(id: string): Promise<any | null> {
  const collection = await col("users");
  if (collection && ObjectId.isValid(id)) {
    return stringifyId(await collection.findOne({ _id: new ObjectId(id) }));
  }
  return memory.users.find((u) => String(u._id) === id) || null;
}

export async function createUser(data: Omit<User, "_id">): Promise<PublicUser> {
  const collection = await col("users");
  if (collection) {
    const result = await collection.insertOne({ ...data });
    return publicUserFromRecord(stringifyId({ ...data, _id: result.insertedId }));
  }
  const stored = { ...data, _id: newId() };
  memory.users.push(stored);
  return publicUserFromRecord(stored);
}

export async function updateUser(id: string, patch: Partial<User>): Promise<PublicUser | null> {
  const safePatch = { ...patch };
  delete safePatch._id;
  delete safePatch.passwordHash;
  delete safePatch.email;

  const collection = await col("users");
  if (collection && ObjectId.isValid(id)) {
    await collection.updateOne({ _id: new ObjectId(id) }, { $set: safePatch });
    return publicUserFromRecord(stringifyId(await collection.findOne({ _id: new ObjectId(id) })));
  }
  const index = memory.users.findIndex((u) => String(u._id) === id);
  if (index < 0) return null;
  memory.users[index] = { ...memory.users[index], ...safePatch };
  return publicUserFromRecord(memory.users[index]);
}

export async function deleteUser(id: string): Promise<boolean> {
  const collection = await col("users");
  if (collection && ObjectId.isValid(id)) {
    await collection.deleteOne({ _id: new ObjectId(id) });
    const sessions = await col("sessions");
    const conversations = await col("conversations");
    if (sessions) await sessions.deleteMany({ userId: id });
    if (conversations) await conversations.deleteMany({ userId: id });
    return true;
  }
  memory.users = memory.users.filter((u) => String(u._id) !== id);
  memory.sessions = memory.sessions.filter((s) => s.userId !== id);
  memory.conversations = memory.conversations.filter((c) => c.userId !== id);
  return true;
}

/* ---------------- Sessions ---------------- */

export async function createSession(data: Omit<PracticeSession, "_id">): Promise<PracticeSession> {
  const collection = await col("sessions");
  if (collection) {
    const result = await collection.insertOne({ ...data });
    return stringifyId({ ...data, _id: result.insertedId });
  }
  const stored = { ...data, _id: newId() } as PracticeSession & { _id: string };
  memory.sessions.unshift(stored);
  return stringifyId(stored);
}

export async function listSessions(userId: string, limit = 60): Promise<PracticeSession[]> {
  const collection = await col("sessions");
  if (collection) {
    const docs = await collection.find({ userId }).sort({ createdAt: -1 }).limit(limit).toArray();
    return docs.map(stringifyId);
  }
  return memory.sessions.filter((s) => s.userId === userId).slice(0, limit).map(stringifyId);
}

export async function getSession(id: string, userId: string): Promise<PracticeSession | null> {
  const collection = await col("sessions");
  if (collection && ObjectId.isValid(id)) {
    return stringifyId(await collection.findOne({ _id: new ObjectId(id), userId }));
  }
  return stringifyId(memory.sessions.find((s) => String(s._id) === id && s.userId === userId) || null);
}

export async function deleteSession(id: string, userId: string): Promise<boolean> {
  const collection = await col("sessions");
  if (collection && ObjectId.isValid(id)) {
    const result = await collection.deleteOne({ _id: new ObjectId(id), userId });
    return result.deletedCount > 0;
  }
  const before = memory.sessions.length;
  memory.sessions = memory.sessions.filter((s) => !(String(s._id) === id && s.userId === userId));
  return memory.sessions.length < before;
}

/* ---------------- Conversations ---------------- */

export async function createConversation(data: Omit<Conversation, "_id">): Promise<Conversation> {
  const collection = await col("conversations");
  if (collection) {
    const result = await collection.insertOne({ ...data });
    return stringifyId({ ...data, _id: result.insertedId });
  }
  const stored = { ...data, _id: newId() } as Conversation & { _id: string };
  memory.conversations.unshift(stored);
  return stringifyId(stored);
}

export async function listConversations(userId: string, limit = 30): Promise<Conversation[]> {
  const collection = await col("conversations");
  if (collection) {
    const docs = await collection.find({ userId }).sort({ startedAt: -1 }).limit(limit).toArray();
    return docs.map(stringifyId);
  }
  return memory.conversations.filter((c) => c.userId === userId).slice(0, limit).map(stringifyId);
}

export async function getConversation(id: string, userId: string): Promise<Conversation | null> {
  const collection = await col("conversations");
  if (collection && ObjectId.isValid(id)) {
    return stringifyId(await collection.findOne({ _id: new ObjectId(id), userId }));
  }
  return stringifyId(memory.conversations.find((c) => String(c._id) === id && c.userId === userId) || null);
}

export async function updateConversation(id: string, userId: string, patch: Partial<Conversation>): Promise<Conversation | null> {
  const safePatch = { ...patch };
  delete safePatch._id;
  delete safePatch.userId;

  const collection = await col("conversations");
  if (collection && ObjectId.isValid(id)) {
    await collection.updateOne({ _id: new ObjectId(id), userId }, { $set: safePatch });
    return getConversation(id, userId);
  }
  const index = memory.conversations.findIndex((c) => String(c._id) === id && c.userId === userId);
  if (index < 0) return null;
  memory.conversations[index] = { ...memory.conversations[index], ...safePatch };
  return stringifyId(memory.conversations[index]);
}

/* ---------------- Catalog ---------------- */

export async function getCatalog(): Promise<Catalog> {
  const collection = await col("catalog");
  if (collection) {
    const doc = await collection.findOne({ key: "main" });
    if (doc && doc.scenes?.length) return stringifyId(doc) as Catalog;
  }
  return catalog;
}

export async function seedCatalog(): Promise<{ inserted: boolean; counts: Record<string, number> }> {
  const collection = await col("catalog");
  if (collection) {
    await collection.updateOne(
      { key: "main" },
      { $set: { ...catalog, key: "main", updatedAt: new Date().toISOString() } },
      { upsert: true },
    );
  }
  return {
    inserted: true,
    counts: {
      scenes: catalog.scenes.length,
      personas: catalog.personas.length,
      themes: catalog.themes.length,
      exercises: catalog.exercises.length,
      programs: catalog.programs.length,
    },
  };
}
