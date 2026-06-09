"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FileUploadZone } from "@/components/FileUploadZone";
import { JobProgress } from "@/components/JobProgress";
import { SearchPanel } from "@/components/SearchPanel";

type UploadedFile = {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  status: "pending" | "processing" | "completed" | "failed";
  chunk_count: number;
  error_message: string | null;
  created_at: string;
  processed_at: string | null;
};

type FileStats = {
  totalFiles: number;
  embeddedFiles: number;
  totalChunks: number;
  pendingFiles: number;
  processingFiles: number;
  failedFiles: number;
};

type JobSummary = {
  batchId: string;
  total: number;
  queued: number;
  running: number;
  completed: number;
  failed: number;
  cancelled?: number;
  progress: number;
  done: boolean;
};

type ProcessingJob = {
  id: string;
  file_name: string;
  status: string;
  stage: string;
  progress: number;
  error_message: string | null;
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function statusColor(status: UploadedFile["status"]): string {
  switch (status) {
    case "completed":
      return "text-green-400";
    case "processing":
      return "text-amber-400";
    case "failed":
      return "text-red-400";
    default:
      return "text-slate-400";
  }
}

export default function Home() {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [stats, setStats] = useState<FileStats>({
    totalFiles: 0,
    embeddedFiles: 0,
    totalChunks: 0,
    pendingFiles: 0,
    processingFiles: 0,
    failedFiles: 0,
  });
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<"supabase" | "local" | null>(null);
  const [activeBatchId, setActiveBatchId] = useState<string | null>(null);
  const [jobSummary, setJobSummary] = useState<JobSummary | null>(null);
  const [jobs, setJobs] = useState<ProcessingJob[]>([]);
  const [cancelling, setCancelling] = useState(false);
  const [deletingFile, setDeletingFile] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const loadFiles = useCallback(async () => {
    const response = await fetch("/api/files");
    const data = await response.json();
    if (response.ok) {
      setFiles(data.files ?? []);
      if (data.stats) setStats(data.stats);
      if (data.storageMode) setStorageMode(data.storageMode);
    }
  }, []);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  const watchBatch = useCallback(
    (batchId: string) => {
      eventSourceRef.current?.close();
      setActiveBatchId(batchId);
      setProcessing(true);

      const source = new EventSource(`/api/jobs/stream?batchId=${batchId}`);
      eventSourceRef.current = source;

      source.onmessage = (event) => {
        const data = JSON.parse(event.data) as {
          jobs: ProcessingJob[];
          summary: JobSummary;
        };

        setJobs(data.jobs ?? []);
        setJobSummary(data.summary ?? null);
        void loadFiles();

        if (data.summary?.done) {
          source.close();
          eventSourceRef.current = null;
          setProcessing(false);
          setActiveBatchId(null);
          const cancelled = data.summary.cancelled ?? 0;
          setMessage(
            cancelled > 0
              ? `Processing stopped · ${cancelled} cancelled`
              : `Processing complete · ${data.summary.completed} embedded` +
                  (data.summary.failed ? ` · ${data.summary.failed} failed` : ""),
          );
        }
      };

      source.onerror = () => {
        source.close();
        eventSourceRef.current = null;
        setProcessing(false);
        setError("Lost connection to job stream. Refresh to check status.");
      };
    },
    [loadFiles],
  );

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;

      setUploading(true);
      setError(null);
      setMessage(null);

      const formData = new FormData();
      for (const file of acceptedFiles) {
        formData.append("files", file);
      }

      try {
        const response = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error ?? "Upload failed");
        }

        const summary = data.summary as
          | { created: number; updated: number; skippedDuplicates: number }
          | undefined;
        if (summary) {
          const parts = [];
          if (summary.created) parts.push(`${summary.created} new`);
          if (summary.updated) parts.push(`${summary.updated} updated`);
          if (summary.skippedDuplicates) parts.push(`${summary.skippedDuplicates} duplicate(s) skipped`);
          setMessage(parts.length ? parts.join(" · ") : "No new files to upload");
        } else {
          setMessage(`Uploaded ${data.uploaded?.length ?? 0} file(s)`);
        }
        await loadFiles();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setUploading(false);
      }
    },
    [loadFiles],
  );

  const handleCancelProcessing = async () => {
    if (!activeBatchId) return;

    setCancelling(true);
    setError(null);

    try {
      const response = await fetch("/api/jobs/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchId: activeBatchId }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Failed to stop processing");
      }

      setMessage(data.message ?? "Processing stopped");
      if (data.summary) setJobSummary(data.summary);
      if (data.jobs) setJobs(data.jobs);
      await loadFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to stop processing");
    } finally {
      setCancelling(false);
    }
  };

  const handleDeleteFile = async (fileName: string) => {
    if (!window.confirm(`Delete "${fileName}" and all its embeddings?`)) return;

    setDeletingFile(fileName);
    setError(null);

    try {
      const response = await fetch(
        `/api/files?fileName=${encodeURIComponent(fileName)}`,
        { method: "DELETE" },
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Failed to delete file");
      }

      setFiles(data.files ?? []);
      if (data.stats) setStats(data.stats);
      setMessage(`Deleted ${fileName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete file");
    } finally {
      setDeletingFile(null);
    }
  };

  const handleProcess = async () => {
    setProcessing(true);
    setError(null);
    setMessage(null);
    setJobSummary(null);
    setJobs([]);

    try {
      const response = await fetch("/api/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Failed to queue jobs");
      }

      if (!data.batchId) {
        setMessage(data.message ?? "No pending files to process");
        setProcessing(false);
        return;
      }

      setMessage(data.message ?? "Queued for background processing");
      watchBatch(data.batchId as string);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to queue jobs");
      setProcessing(false);
    }
  };

  const pendingCount = files.filter(
    (f) => f.status === "pending" || f.status === "failed",
  ).length;
  const embeddedFileNames = files
    .filter((f) => f.status === "completed")
    .map((f) => f.file_name);

  return (
    <main className="min-h-screen px-6 py-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-10">
          <h1 className="text-3xl font-semibold tracking-tight">MechEmbedder</h1>
          <p className="mt-2 text-[var(--muted)]">
            Upload mechanical engineering documents and embed them into Supabase
            via OpenRouter.
          </p>
        </header>

        {storageMode === "local" && (
          <p className="mb-6 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-200">
            Using local storage (Supabase tables not found). Uploads and embeddings work locally.
            Run <code className="rounded bg-black/30 px-1">supabase/schema.sql</code> in the SQL Editor, or{" "}
            <code className="rounded bg-black/30 px-1">npm run db:setup</code> with{" "}
            <code className="rounded bg-black/30 px-1">SUPABASE_DB_URL</code> set, then restart.
          </p>
        )}

        <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-green-500/30 bg-green-500/10 px-4 py-3">
            <p className="text-2xl font-semibold text-green-300">{stats.embeddedFiles}</p>
            <p className="text-sm text-[var(--muted)]">Files embedded</p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-3">
            <p className="text-2xl font-semibold">{stats.totalChunks}</p>
            <p className="text-sm text-[var(--muted)]">Total chunks</p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-3">
            <p className="text-2xl font-semibold">{stats.pendingFiles}</p>
            <p className="text-sm text-[var(--muted)]">Pending</p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-3">
            <p className="text-2xl font-semibold">{stats.totalFiles}</p>
            <p className="text-sm text-[var(--muted)]">Total uploaded</p>
          </div>
        </section>

        {(processing || activeBatchId) && (
          <JobProgress
            summary={jobSummary}
            jobs={jobs}
            onCancel={() => void handleCancelProcessing()}
            cancelling={cancelling}
          />
        )}

        <FileUploadZone
          onDrop={onDrop}
          disabled={uploading || processing}
        />

        <div className="mb-8 flex flex-wrap items-center gap-3">
          <button
            onClick={() => void handleProcess()}
            disabled={processing || pendingCount === 0}
            className="rounded-lg bg-[var(--accent)] px-5 py-2.5 font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {processing ? "Processing..." : `Process (${pendingCount} pending)`}
          </button>
          <button
            onClick={() => void loadFiles()}
            className="rounded-lg border border-[var(--border)] px-4 py-2.5 text-sm hover:bg-[var(--card)]"
          >
            Refresh
          </button>
        </div>

        <p className="mb-6 text-sm text-[var(--muted)]">
          Run <code className="rounded bg-black/30 px-1">npm run worker</code> or{" "}
          <code className="rounded bg-black/30 px-1">npm run dev:all</code> to process queued jobs in the background.
        </p>

        {message && (
          <p className="mb-4 rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-3 text-green-300">
            {message}
          </p>
        )}
        {error && (
          <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-red-300">
            {error}
          </p>
        )}

        <SearchPanel fileNames={embeddedFileNames} />

        <section className="rounded-xl border border-[var(--border)] bg-[var(--card)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
            <h2 className="font-medium">Uploaded Files</h2>
            <span className="text-sm text-[var(--muted)]">
              {stats.embeddedFiles} of {stats.totalFiles} embedded
            </span>
          </div>

          {files.length === 0 ? (
            <p className="px-5 py-8 text-center text-[var(--muted)]">
              No files uploaded yet.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {files.map((file) => (
                <li
                  key={file.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <p className="font-medium">{file.file_name}</p>
                    <p className="text-sm text-[var(--muted)]">
                      {file.file_type} · {formatBytes(file.file_size)}
                      {file.chunk_count > 0 && ` · ${file.chunk_count} chunks`}
                    </p>
                    {file.error_message && (
                      <p className="mt-1 text-sm text-red-400">{file.error_message}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-sm font-medium capitalize ${statusColor(file.status)}`}>
                      {file.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteFile(file.file_name)}
                      disabled={deletingFile === file.file_name}
                      className="rounded-lg border border-red-500/30 px-3 py-1 text-sm text-red-300 transition hover:bg-red-500/10 disabled:opacity-50"
                    >
                      {deletingFile === file.file_name ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
