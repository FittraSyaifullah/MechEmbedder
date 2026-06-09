-- Phase D: full-text + vector search

ALTER TABLE mech_document_chunks
  ADD COLUMN IF NOT EXISTS content_tsv tsvector;

CREATE OR REPLACE FUNCTION mech_document_chunks_tsv_trigger()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.content_tsv := to_tsvector('english', COALESCE(NEW.content, ''));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS mech_document_chunks_tsv_update ON mech_document_chunks;
CREATE TRIGGER mech_document_chunks_tsv_update
  BEFORE INSERT OR UPDATE OF content
  ON mech_document_chunks
  FOR EACH ROW
  EXECUTE FUNCTION mech_document_chunks_tsv_trigger();

UPDATE mech_document_chunks
SET content_tsv = to_tsvector('english', COALESCE(content, ''))
WHERE content_tsv IS NULL;

CREATE INDEX IF NOT EXISTS mech_document_chunks_content_tsv_idx
  ON mech_document_chunks
  USING GIN (content_tsv);

CREATE OR REPLACE FUNCTION mech_match_chunks_vector(
  query_embedding vector(1536),
  match_count integer DEFAULT 10,
  filter_file_name text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  file_name text,
  file_type text,
  chunk_index integer,
  content text,
  metadata jsonb,
  similarity double precision
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    c.id,
    c.file_name,
    c.file_type,
    c.chunk_index,
    c.content,
    c.metadata,
    1 - (c.embedding <=> query_embedding) AS similarity
  FROM mech_document_chunks c
  WHERE c.embedding IS NOT NULL
    AND (filter_file_name IS NULL OR c.file_name = filter_file_name)
  ORDER BY c.embedding <=> query_embedding
  LIMIT GREATEST(match_count, 1);
$$;

CREATE OR REPLACE FUNCTION mech_match_chunks_hybrid(
  query_text text,
  query_embedding vector(1536),
  match_count integer DEFAULT 10,
  filter_file_name text DEFAULT NULL,
  vector_weight double precision DEFAULT 0.7,
  keyword_weight double precision DEFAULT 0.3
)
RETURNS TABLE (
  id uuid,
  file_name text,
  file_type text,
  chunk_index integer,
  content text,
  metadata jsonb,
  similarity double precision,
  keyword_score double precision,
  combined_score double precision
)
LANGUAGE sql
STABLE
AS $$
  WITH vector_hits AS (
    SELECT
      c.id,
      c.file_name,
      c.file_type,
      c.chunk_index,
      c.content,
      c.metadata,
      1 - (c.embedding <=> query_embedding) AS similarity
    FROM mech_document_chunks c
    WHERE c.embedding IS NOT NULL
      AND (filter_file_name IS NULL OR c.file_name = filter_file_name)
    ORDER BY c.embedding <=> query_embedding
    LIMIT GREATEST(match_count * 4, 4)
  ),
  keyword_hits AS (
    SELECT
      c.id,
      c.file_name,
      c.file_type,
      c.chunk_index,
      c.content,
      c.metadata,
      ts_rank_cd(c.content_tsv, plainto_tsquery('english', query_text)) AS keyword_score
    FROM mech_document_chunks c
    WHERE c.content_tsv @@ plainto_tsquery('english', query_text)
      AND (filter_file_name IS NULL OR c.file_name = filter_file_name)
    ORDER BY keyword_score DESC
    LIMIT GREATEST(match_count * 4, 4)
  ),
  merged AS (
    SELECT
      COALESCE(v.id, k.id) AS id,
      COALESCE(v.file_name, k.file_name) AS file_name,
      COALESCE(v.file_type, k.file_type) AS file_type,
      COALESCE(v.chunk_index, k.chunk_index) AS chunk_index,
      COALESCE(v.content, k.content) AS content,
      COALESCE(v.metadata, k.metadata) AS metadata,
      COALESCE(v.similarity, 0) AS similarity,
      COALESCE(k.keyword_score, 0) AS keyword_score
    FROM vector_hits v
    FULL OUTER JOIN keyword_hits k ON v.id = k.id
  )
  SELECT
    id,
    file_name,
    file_type,
    chunk_index,
    content,
    metadata,
    similarity,
    keyword_score,
    (similarity * vector_weight + keyword_score * keyword_weight) AS combined_score
  FROM merged
  ORDER BY combined_score DESC
  LIMIT GREATEST(match_count, 1);
$$;
