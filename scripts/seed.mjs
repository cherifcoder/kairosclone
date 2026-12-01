import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { MongoClient } from "mongodb";
import { catalog } from "../lib/seed.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnv() {
  const values = {};
  for (const file of [".env.local", ".env"]) {
    try {
      const content = readFileSync(resolve(root, file), "utf8");
      for (const line of content.split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (!match) continue;
        const value = match[2].replace(/^["']|["']$/g, "");
        if (!values[match[1]]) values[match[1]] = value;
      }
    } catch { /* fichier absent */ }
  }
  return values;
}

const env = loadEnv();
const uri = env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI manquant dans .env.local");
  process.exit(1);
}

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
try {
  await client.connect();
  const db = client.db(env.MONGODB_DB || "kairosclone");
  await db.collection("catalog").updateOne(
    { key: "main" },
    { $set: { ...catalog, key: "main", updatedAt: new Date().toISOString() } },
    { upsert: true },
  );
  console.log("Catalogue inséré :", {
    scenes: catalog.scenes.length,
    personas: catalog.personas.length,
    themes: catalog.themes.length,
    exercises: catalog.exercises.length,
    programs: catalog.programs.length,
  });
} catch (error) {
  console.error("Échec du seed :", error.message);
  process.exitCode = 1;
} finally {
  await client.close();
}
