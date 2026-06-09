"use client";

import { useState } from "react";

type SearchResult = {
  id: string;
  file_name: string;
  file_type: string;
  chunk_index: number;
  content: string;
  similarity: number;
  keyword_score?: number;
  combined_score?: number;
  metadata: Record<string, unknown>;
};

type SearchPanelProps = {
  fileNames: string[];
};

export function SearchPanel({ fileNames }: SearchPanelProps) {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"hybrid" | "vector">("hybrid");
  const [fileName, setFileName] = useState("");
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [lastMode, setLastMode] = useState<string | null>(null);

  const handleSearch = async () => {
    if (!query.trim()) return;

    setSearching(true);
    setError(null);

    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          mode,
          fileName: fileName || undefined,
          limit: 10,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Search failed");
      }

      setResults(data.results ?? []);
      setLastMode(data.mode ?? mode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  return (
    <section className="mb-8 rounded-xl border border-[var(--border)] bg-[var(--card)]">
      <div className="border-b border-[var(--border)] px-5 py-4">
        <h2 className="font-medium">Search embedded documents</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Hybrid search combines vector similarity and keyword matching.
        </p>
      </div>

      <div className="space-y-4 px-5 py-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void handleSearch();
            }}
            placeholder="e.g. motor torque limits, M8 bolt spec, bearing load"
            className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-2.5 outline-none focus:border-[var(--accent)]"
          />
          <button
            onClick={() => void handleSearch()}
            disabled={searching || !query.trim()}
            className="rounded-lg bg-[var(--accent)] px-5 py-2.5 font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {searching ? "Searching..." : "Search"}
          </button>
        </div>

        <div className="flex flex-wrap gap-3 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-[var(--muted)]">Mode</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "hybrid" | "vector")}
              className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5"
            >
              <option value="hybrid">Hybrid</option>
              <option value="vector">Vector only</option>
            </select>
          </label>

          <label className="flex items-center gap-2">
            <span className="text-[var(--muted)]">File</span>
            <select
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5"
            >
              <option value="">All files</option>
              {fileNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error && (
          <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-red-300">
            {error}
          </p>
        )}

        {results.length > 0 && (
          <div>
            <p className="mb-3 text-sm text-[var(--muted)]">
              {results.length} result(s) · {lastMode} search
            </p>
            <ul className="space-y-3">
              {results.map((result) => (
                <li
                  key={result.id}
                  className="rounded-lg border border-[var(--border)] px-4 py-3"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{result.file_name}</p>
                    <p className="text-xs text-[var(--muted)]">
                      chunk {result.chunk_index + 1}
                      {typeof result.metadata.pageNumber === "number" &&
                        ` · page ${String(result.metadata.pageNumber)}`}
                      {typeof result.metadata.parentTitle === "string" &&
                        ` · ${result.metadata.parentTitle}`}
                      {typeof result.metadata.childIndex === "number" &&
                        typeof result.metadata.childCount === "number" &&
                        result.metadata.childCount > 1 &&
                        ` · part ${result.metadata.childIndex + 1}/${result.metadata.childCount}`}
                    </p>
                  </div>
                  {typeof result.metadata.parentContent === "string" &&
                    result.metadata.parentContent !== result.content && (
                      <details className="mb-2 text-xs text-[var(--muted)]">
                        <summary className="cursor-pointer select-none">
                          Section context
                          {typeof result.metadata.parentTitle === "string" &&
                            `: ${result.metadata.parentTitle}`}
                        </summary>
                        <p className="mt-2 line-clamp-6 whitespace-pre-wrap border-l-2 border-[var(--border)] pl-3">
                          {result.metadata.parentContent}
                        </p>
                      </details>
                    )}
                  <p className="line-clamp-4 whitespace-pre-wrap text-sm text-[var(--muted)]">
                    {result.content}
                  </p>
                  <p className="mt-2 text-xs text-[var(--muted)]">
                    similarity {(result.similarity * 100).toFixed(1)}%
                    {result.keyword_score != null &&
                      ` · keyword ${(result.keyword_score * 100).toFixed(1)}%`}
                    {result.combined_score != null &&
                      ` · combined ${(result.combined_score * 100).toFixed(1)}%`}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
