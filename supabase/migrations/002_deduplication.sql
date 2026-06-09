-- Deduplication: unique content hash per file, unique chunk per file+index

ALTER TABLE mech_uploaded_files
  ADD COLUMN IF NOT EXISTS content_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS mech_uploaded_files_content_hash_idx
  ON mech_uploaded_files (content_hash)
  WHERE content_hash IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS mech_document_chunks_file_chunk_idx
  ON mech_document_chunks (file_name, chunk_index);
