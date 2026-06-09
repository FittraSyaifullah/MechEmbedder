import { config } from "./config";
import { hashText } from "./content-hash";
import { getEmbedCache } from "./embed-cache";

type EmbeddingResponse = {
  data: Array<{ embedding: number[]; index: number }>;
};

export type EmbedStats = {
  requested: number;
  cacheHits: number;
  cacheMisses: number;
};

async function embedTextsDirect(texts: string[]): Promise<number[][]> {
  if (!config.openRouterApiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }

  if (texts.length === 0) return [];

  const response = await fetch("https://openrouter.ai/api/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.openRouterApiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://mech-embedder.local",
      "X-Title": "MechEmbedder",
    },
    body: JSON.stringify({
      model: config.embeddingModel,
      input: texts,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`OpenRouter embedding failed: ${response.status} ${errorBody}`);
  }

  const payload = (await response.json()) as EmbeddingResponse;
  return payload.data
    .sort((a, b) => a.index - b.index)
    .map((item) => item.embedding);
}

export async function embedTexts(
  texts: string[],
  stats?: EmbedStats,
): Promise<number[][]> {
  if (texts.length === 0) return [];

  if (stats) {
    stats.requested += texts.length;
  }

  if (!config.embedCacheEnabled) {
    const embeddings = await embedTextsDirect(texts);
    if (stats) stats.cacheMisses += texts.length;
    return embeddings;
  }

  const cache = await getEmbedCache();
  const textHashes = texts.map((text) => hashText(text));
  const cached = await cache.getMany(config.embeddingModel, textHashes);

  const results: number[][] = new Array(texts.length);
  const missIndices: number[] = [];
  const missTexts: string[] = [];
  const missHashes: string[] = [];

  for (let i = 0; i < texts.length; i++) {
    const hit = cached.get(textHashes[i]);
    if (hit) {
      results[i] = hit;
      if (stats) stats.cacheHits += 1;
    } else {
      missIndices.push(i);
      missTexts.push(texts[i]);
      missHashes.push(textHashes[i]);
      if (stats) stats.cacheMisses += 1;
    }
  }

  if (missTexts.length > 0) {
    const fresh = await embedTextsDirect(missTexts);
    const toStore: Array<{ textHash: string; embedding: number[] }> = [];

    for (let j = 0; j < missIndices.length; j += 1) {
      results[missIndices[j]] = fresh[j];
      toStore.push({ textHash: missHashes[j], embedding: fresh[j] });
    }

    await cache.setMany(config.embeddingModel, toStore);
  }

  return results;
}

export async function embedQuery(query: string): Promise<number[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new Error("Search query cannot be empty");
  }

  const [embedding] = await embedTexts([trimmed]);
  return embedding;
}
