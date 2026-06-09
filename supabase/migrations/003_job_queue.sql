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
