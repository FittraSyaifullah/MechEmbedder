import fs from "fs/promises";
import path from "path";
import { config } from "../config";
import { cosineSimilarity } from "./cosine";
import { keywordScore } from "./keyword";
import type { SearchRequest, SearchResult, SearchStore } from "./types";

type LocalChunk = {
  id: string;
  file_name: string;
  file_type: string;
  chunk_index: number;
  content: string;
  embedding: number[];
  metadata: Record<string, unknown>;
};

const CHUNKS_PATH = path.resolve(process.cwd(), "data", "mech_document_chunks.json");

async function readChunks(): Promise<LocalChunk[]> {
  try {
    const raw = await fs.readFile(CHUNKS_PATH, "utf-8");
    return JSON.parse(raw) as LocalChunk[];
  } catch {
    return [];
  }
}

function rankResults(
  chunks: LocalChunk[],
  request: SearchRequest,
  queryEmbedding: number[],
): SearchResult[] {
  const limit = request.limit ?? config.searchDefaultLimit;
  const fileFilter = request.fileName?.trim();

  const scored = chunks
    .filter((chunk) => !fileFilter || chunk.file_name === fileFilter)
    .map((chunk) => {
      const similarity = cosineSimilarity(queryEmbedding, chunk.embedding ?? []);
      const keyword = keywordScore(request.query, chunk.content);
      const combined =
        request.mode === "vector"
          ? similarity
          : similarity * config.searchVectorWeight + keyword * config.searchKeywordWeight;

      return {
        id: chunk.id,
        file_name: chunk.file_name,
        file_type: chunk.file_type,
        chunk_index: chunk.chunk_index,
        content: chunk.content,
        metadata: chunk.metadata ?? {},
        similarity,
        keyword_score: keyword,
        combined_score: combined,
      };
    })
    .sort((a, b) => (b.combined_score ?? 0) - (a.combined_score ?? 0))
    .slice(0, limit);

  return scored;
}

export function createLocalSearchStore(): SearchStore {
  return {
    mode: "local",

    async search(request, queryEmbedding) {
      const chunks = await readChunks();
      return rankResults(chunks, request, queryEmbedding);
    },
  };
}
