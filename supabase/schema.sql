-- Run this in the Supabase SQL Editor

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS mech_document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  content_tsv tsvector,
  embedding vector(1536),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS mech_document_chunks_embedding_idx
  ON mech_document_chunks
  USING hnsw (embedding vector_cosine_ops);

CREATE INDEX IF NOT EXISTS mech_document_chunks_file_name_idx
  ON mech_document_chunks (file_name);

CREATE INDEX IF NOT EXISTS mech_document_chunks_content_tsv_idx
  ON mech_document_chunks
  USING GIN (content_tsv);

CREATE TABLE IF NOT EXISTS mech_uploaded_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name TEXT NOT NULL UNIQUE,
  file_type TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  storage_path TEXT NOT NULL,
  content_hash TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  chunk_count INTEGER DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS mech_uploaded_files_content_hash_idx
  ON mech_uploaded_files (content_hash)
  WHERE content_hash IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS mech_document_chunks_file_chunk_idx
  ON mech_document_chunks (file_name, chunk_index);

ALTER TABLE mech_document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE mech_uploaded_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow service role full access on mech_document_chunks"
  ON mech_document_chunks FOR ALL
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow service role full access on mech_uploaded_files"
  ON mech_uploaded_files FOR ALL
  USING (true)
  WITH CHECK (true);

CREATE TABLE IF NOT EXISTS mech_processing_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  stage TEXT NOT NULL DEFAULT 'queued',
  progress INTEGER NOT NULL DEFAULT 0,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS mech_processing_jobs_batch_id_idx
  ON mech_processing_jobs (batch_id);

CREATE INDEX IF NOT EXISTS mech_processing_jobs_status_idx
  ON mech_processing_jobs (status);

ALTER TABLE mech_processing_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow service role full access on mech_processing_jobs"
  ON mech_processing_jobs FOR ALL
  USING (true)
  WITH CHECK (true);

CREATE TABLE IF NOT EXISTS mech_embed_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  text_hash TEXT NOT NULL,
  embedding_model TEXT NOT NULL,
  embedding vector(1536) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (text_hash, embedding_model)
);

CREATE INDEX IF NOT EXISTS mech_embed_cache_lookup_idx
  ON mech_embed_cache (embedding_model, text_hash);

ALTER TABLE mech_embed_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow service role full access on mech_embed_cache"
  ON mech_embed_cache FOR ALL
  USING (true)
  WITH CHECK (true);
