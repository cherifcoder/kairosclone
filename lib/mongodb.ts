import { MongoClient, type Db } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "kairosclone";

let clientPromise: Promise<MongoClient> | null = null;

export function hasMongoConfig(): boolean {
  return Boolean(uri);
}

export async function getDb(): Promise<Db | null> {
  if (!uri) return null;

  try {
    if (!clientPromise) {
      clientPromise = new MongoClient(uri, {
        maxPoolSize: 10,
        minPoolSize: 0,
        serverSelectionTimeoutMS: 8000,
        retryWrites: true,
      }).connect();
    }
    return (await clientPromise).db(dbName);
  } catch {
    clientPromise = null;
    return null;
  }
}
