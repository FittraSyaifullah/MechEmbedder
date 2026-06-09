export type SearchMode = "hybrid" | "vector";

export type SearchRequest = {
  query: string;
  limit?: number;
  fileName?: string;
  mode?: SearchMode;
};

export type SearchResult = {
  id: string;
  file_name: string;
  file_type: string;
  chunk_index: number;
  content: string;
  metadata: Record<string, unknown>;
  similarity: number;
  keyword_score?: number;
  combined_score?: number;
};

export type SearchResponse = {
  query: string;
  mode: SearchMode;
  results: SearchResult[];
  storageMode: "supabase" | "local";
};

export type SearchStore = {
  mode: "supabase" | "local";
  search(request: SearchRequest, queryEmbedding: number[]): Promise<SearchResult[]>;
};
