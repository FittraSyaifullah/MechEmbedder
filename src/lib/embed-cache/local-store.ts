import fs from "fs/promises";
import path from "path";
import type { EmbedCacheEntry, EmbedCacheStore } from "./types";

const DATA_DIR = path.resolve(process.cwd(), "data");
const CACHE_PATH = path.join(DATA_DIR, "mech_embed_cache.json");

function cacheKey(model: string, textHash: string): string {
  return `${model}:${textHash}`;
}

async function readCache(): Promise<EmbedCacheEntry[]> {
  try {
    const raw = await fs.readFile(CACHE_PATH, "utf-8");
    return JSON.parse(raw) as EmbedCacheEntry[];
  } catch {
    return [];
  }
}

async function writeCache(entries: EmbedCacheEntry[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(CACHE_PATH, JSON.stringify(entries, null, 2), "utf-8");
}

export function createLocalEmbedCacheStore(): EmbedCacheStore {
  return {
    mode: "local",

    async getMany(model, textHashes) {
      const entries = await readCache();
      const wanted = new Set(textHashes);
      const result = new Map<string, number[]>();

      for (const entry of entries) {
        if (entry.embedding_model !== model) continue;
        if (!wanted.has(entry.text_hash)) continue;
        result.set(entry.text_hash, entry.embedding);
      }

      return result;
    },

    async setMany(model, items) {
      if (items.length === 0) return;

      const entries = await readCache();
      const byKey = new Map(
        entries.map((entry) => [cacheKey(entry.embedding_model, entry.text_hash), entry]),
      );
      const now = new Date().toISOString();

      for (const item of items) {
        byKey.set(cacheKey(model, item.textHash), {
          text_hash: item.textHash,
          embedding_model: model,
          embedding: item.embedding,
          created_at: now,
        });
      }

      await writeCache([...byKey.values()]);
    },
  };
}
