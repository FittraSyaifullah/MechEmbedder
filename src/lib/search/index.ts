import { createServiceClient } from "../supabase";
import { createLocalSearchStore } from "./local-search";
import { createSupabaseSearchStore } from "./supabase-search";
import type { SearchRequest, SearchResponse, SearchStore } from "./types";
import { embedQuery } from "../embeddings";

let cachedStore: SearchStore | null = null;

async function supabaseSearchReady(): Promise<boolean> {
  try {
    const supabase = createServiceClient();
    const { error } = await supabase.rpc("mech_match_chunks_vector", {
      query_embedding: Array(1536).fill(0),
      match_count: 1,
      filter_file_name: null,
    });

    if (!error) return true;
    return !error.message.includes("Could not find the function");
  } catch {
    return false;
  }
}

export async function getSearchStore(): Promise<SearchStore> {
  if (cachedStore) return cachedStore;

  if (await supabaseSearchReady()) {
    cachedStore = createSupabaseSearchStore();
  } else {
    cachedStore = createLocalSearchStore();
  }

  return cachedStore;
}

export async function searchDocuments(
  request: SearchRequest,
): Promise<SearchResponse> {
  const store = await getSearchStore();
  const mode = request.mode ?? "hybrid";
  const queryEmbedding = await embedQuery(request.query);
  const results = await store.search({ ...request, mode }, queryEmbedding);

  return {
    query: request.query,
    mode,
    results,
    storageMode: store.mode,
  };
}
