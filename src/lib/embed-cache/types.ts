export type EmbedCacheEntry = {
  text_hash: string;
  embedding_model: string;
  embedding: number[];
  created_at: string;
};

export type EmbedCacheStore = {
  mode: "supabase" | "local";
  getMany(model: string, textHashes: string[]): Promise<Map<string, number[]>>;
  setMany(model: string, entries: Array<{ textHash: string; embedding: number[] }>): Promise<void>;
};
