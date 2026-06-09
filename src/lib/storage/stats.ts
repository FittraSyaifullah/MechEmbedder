import type { FileStats, StoredFile } from "./types";

export function buildFileStats(files: StoredFile[]): FileStats {
  const embeddedFiles = files.filter((f) => f.status === "completed");
  return {
    totalFiles: files.length,
    embeddedFiles: embeddedFiles.length,
    totalChunks: embeddedFiles.reduce((sum, f) => sum + (f.chunk_count ?? 0), 0),
    pendingFiles: files.filter((f) => f.status === "pending").length,
    processingFiles: files.filter((f) => f.status === "processing").length,
    failedFiles: files.filter((f) => f.status === "failed").length,
  };
}
