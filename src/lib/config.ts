function readInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const config = {
  embeddingModel: process.env.DOCS_EMBEDDING_MODEL ?? "openai/text-embedding-3-small",
  embeddingDim: Number(process.env.DOCS_EMBEDDING_DIM ?? 1536),
  openRouterApiKey: process.env.OPENROUTER_API_KEY ?? "",
  supabaseUrl: process.env.SUPABASE_URL ?? "",
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  uploadDir: process.env.UPLOAD_DIR ?? "uploads",
  // Phase 1: fewer chunks, larger embed batches
  chunkSize: readInt("DOCS_CHUNK_SIZE", 2500),
  chunkOverlap: readInt("DOCS_CHUNK_OVERLAP", 150),
  embedBatchSize: readInt("EMBED_BATCH_SIZE", 50),
  embedConcurrency: readInt("EMBED_CONCURRENCY", 3),
  // Phase 2: parallel files
  fileConcurrency: readInt("FILE_CONCURRENCY", 2),
  // Phase 3: background worker
  workerPollMs: readInt("WORKER_POLL_MS", 2000),
  // Phase A: context prefix before embedding
  embedContextPrefix: process.env.EMBED_CONTEXT_PREFIX !== "false",
  // Phase B: PDF page-boundary chunking
  pdfPageChunking: process.env.PDF_PAGE_CHUNKING !== "false",
  // Phase C: embedding cache by text hash
  embedCacheEnabled: process.env.EMBED_CACHE_ENABLED !== "false",
  // Phase D: search
  searchDefaultLimit: readInt("SEARCH_DEFAULT_LIMIT", 10),
  searchDefaultMode:
    process.env.SEARCH_DEFAULT_MODE === "vector" ? "vector" : "hybrid",
  searchVectorWeight: Number(process.env.SEARCH_VECTOR_WEIGHT ?? 0.7),
  searchKeywordWeight: Number(process.env.SEARCH_KEYWORD_WEIGHT ?? 0.3),
  // Phase E: semantic + parent-child chunking
  semanticChunking: process.env.SEMANTIC_CHUNKING !== "false",
  childChunkSize: readInt("CHILD_CHUNK_SIZE", 1000),
  childChunkOverlap: readInt("CHILD_CHUNK_OVERLAP", 100),
  parentMaxLength: readInt("PARENT_MAX_LENGTH", 6000),
};
