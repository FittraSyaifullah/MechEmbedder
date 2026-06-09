import { createLocalEmbedCacheStore } from "./local-store";
import { createSupabaseEmbedCacheStore } from "./supabase-store";
import type { EmbedCacheStore } from "./types";
import { createServiceClient } from "../supabase";

let cachedStore: EmbedCacheStore | null = null;

async function supabaseCacheTableReady(): Promise<boolean> {
  try {
    const supabase = createServiceClient();
    const { error } = await supabase.from("mech_embed_cache").select("id").limit(1);
    return !error;
  } catch {
    return false;
  }
}

export async function getEmbedCache(): Promise<EmbedCacheStore> {
  if (cachedStore) return cachedStore;

  if (await supabaseCacheTableReady()) {
    cachedStore = createSupabaseEmbedCacheStore();
  } else {
    cachedStore = createLocalEmbedCacheStore();
  }

  return cachedStore;
}
