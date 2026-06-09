import { config } from "../config";
import { createServiceClient } from "../supabase";
import type { SearchStore } from "./types";

export function createSupabaseSearchStore(): SearchStore {
  return {
    mode: "supabase",

    async search(request, queryEmbedding) {
      const supabase = createServiceClient();
      const limit = request.limit ?? config.searchDefaultLimit;
      const filterFileName = request.fileName?.trim() || null;
      const mode = request.mode ?? config.searchDefaultMode;

      if (mode === "hybrid") {
        const { data, error } = await supabase.rpc("mech_match_chunks_hybrid", {
          query_text: request.query,
          query_embedding: queryEmbedding,
          match_count: limit,
          filter_file_name: filterFileName,
          vector_weight: config.searchVectorWeight,
          keyword_weight: config.searchKeywordWeight,
        });

        if (error) throw new Error(error.message);

        return (data ?? []).map((row: Record<string, unknown>) => ({
          id: String(row.id),
          file_name: String(row.file_name),
          file_type: String(row.file_type),
          chunk_index: Number(row.chunk_index),
          content: String(row.content),
          metadata: (row.metadata as Record<string, unknown>) ?? {},
          similarity: Number(row.similarity ?? 0),
          keyword_score: Number(row.keyword_score ?? 0),
          combined_score: Number(row.combined_score ?? 0),
        }));
      }

      const { data, error } = await supabase.rpc("mech_match_chunks_vector", {
        query_embedding: queryEmbedding,
        match_count: limit,
        filter_file_name: filterFileName,
      });

      if (error) throw new Error(error.message);

      return (data ?? []).map((row: Record<string, unknown>) => ({
        id: String(row.id),
        file_name: String(row.file_name),
        file_type: String(row.file_type),
        chunk_index: Number(row.chunk_index),
        content: String(row.content),
        metadata: (row.metadata as Record<string, unknown>) ?? {},
        similarity: Number(row.similarity ?? 0),
        combined_score: Number(row.similarity ?? 0),
      }));
    },
  };
}
