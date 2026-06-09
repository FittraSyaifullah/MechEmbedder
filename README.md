# MechEmbedder

Upload mechanical engineering documents, embed them with OpenRouter, and store vectors in Supabase.

## Supported formats

- Documents: PDF, CSV, JSON, TXT, MD
- CAD: STL, STEP/STP, DWG (metadata + text extraction)

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy `.env.example` to `.env.local` and set `OPENROUTER_API_KEY`.

3. Run the Supabase schema in `supabase/schema.sql` (SQL Editor).

4. Start the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Flow

1. Upload files via drag-and-drop.
2. Click **Process** to parse, chunk, embed (OpenRouter), and store in Supabase `mech_document_chunks`.
3. **Stop processing** cancels queued/running jobs for the current batch.
4. **Delete** removes a file, its chunks, disk copy, and any related jobs.

## Environment

| Variable | Description |
|----------|-------------|
| `OPENROUTER_API_KEY` | OpenRouter API key |
| `DOCS_EMBEDDING_MODEL` | Default: `openai/text-embedding-3-small` |
| `DOCS_EMBEDDING_DIM` | Default: `1536` |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side Supabase key |

## Processing speed (phased)

### Phase 1 — chunking + parallel embed batches ✅
- Larger chunks (`DOCS_CHUNK_SIZE=2500`) → fewer API calls
- Bigger embed batches (`EMBED_BATCH_SIZE=50`)
- Concurrent batches per file (`EMBED_CONCURRENCY=3`)

### Phase 2 — parallel files ✅
- Process multiple files at once (`FILE_CONCURRENCY=2`)

### Phase 3 — background worker ✅
- **Process** queues jobs and returns immediately
- `npm run worker` processes the queue in the background
- Live progress via SSE (`/api/jobs/stream`)
- Avoids Next.js API timeouts on large uploads

```bash
# Run web + worker together
npm run dev:all

# Or in separate terminals
npm run dev
npm run worker
```

### Phase A — context prefixes ✅
- Each chunk is embedded with document context: filename, type, metadata, chunk position
- Raw chunk text is still stored in `content`; prefix is in `metadata.contextPrefix`
- Disable with `EMBED_CONTEXT_PREFIX=false`

### Phase B — page-aware PDF chunking ✅
- PDFs are parsed per page with `pdfjs-dist` (falls back to `pdf-parse`)
- Chunks never span page boundaries; long pages split within the page only
- Each chunk stores `pageNumber` in metadata and context prefix
- Disable with `PDF_PAGE_CHUNKING=false`

### Phase C — embedding cache ✅
- Caches embeddings by SHA-256 hash of embed text + model name
- Re-processing identical chunks skips OpenRouter API calls
- Stored in `mech_embed_cache` (Supabase) or `data/mech_embed_cache.json` (local)
- Worker logs cache hits/misses per file
- Disable with `EMBED_CACHE_ENABLED=false`

### Phase D — search API + hybrid retrieval ✅
- `POST /api/search` — embeds query, searches `mech_document_chunks`
- **Hybrid mode** (default): 70% vector + 30% keyword (`tsvector`)
- **Vector mode**: cosine similarity only
- Filter by file name; UI search panel on homepage
- Run `npm run db:migrate` for `005_search.sql` RPC functions

### Phase E — semantic + parent-child chunking ✅
- Splits documents by headings, numbered sections, or paragraph groups before chunking
- Large sections become **parent units**; smaller **child chunks** (default 1000 chars) are embedded for retrieval
- Child chunks store `parentId`, `parentTitle`, `parentContent` in metadata for section context in search
- PDF page chunking uses the same parent-child strategy per page when semantic chunking is on
- Context prefix includes section title when available
- Disable with `SEMANTIC_CHUNKING=false`
- Tune child size with `CHILD_CHUNK_SIZE`, `CHILD_CHUNK_OVERLAP`, `PARENT_MAX_LENGTH`

Re-process files after enabling to regenerate chunks (dedup skips already-completed uploads).

Tune in `.env.local` — increase `EMBED_CONCURRENCY` / `FILE_CONCURRENCY` cautiously to avoid OpenRouter rate limits.
