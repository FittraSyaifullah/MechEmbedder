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
