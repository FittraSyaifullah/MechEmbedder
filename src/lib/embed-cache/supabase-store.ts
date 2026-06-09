import { createServiceClient } from "../supabase";
import type { EmbedCacheStore } from "./types";

export function createSupabaseEmbedCacheStore(): EmbedCacheStore {
  return {
    mode: "supabase",

    async getMany(model, textHashes) {
      if (textHashes.length === 0) return new Map();

      const supabase = createServiceClient();
      const { data, error } = await supabase
        .from("mech_embed_cache")
        .select("text_hash, embedding")
        .eq("embedding_model", model)
        .in("text_hash", textHashes);

      if (error) throw new Error(error.message);

      const result = new Map<string, number[]>();
      for (const row of data ?? []) {
        result.set(row.text_hash, row.embedding as number[]);
      }
      return result;
    },

    async setMany(model, items) {
      if (items.length === 0) return;

      const supabase = createServiceClient();
      const rows = items.map((item) => ({
        text_hash: item.textHash,
        embedding_model: model,
        embedding: item.embedding,
      }));

      const { error } = await supabase
        .from("mech_embed_cache")
        .upsert(rows, { onConflict: "text_hash,embedding_model" });

      if (error) throw new Error(error.message);
    },
  };
}
