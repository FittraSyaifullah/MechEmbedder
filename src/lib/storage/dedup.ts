import { randomUUID } from "crypto";
import type { StoredFile, UpsertFileInput, UpsertFileResult } from "./types";

export function resolveFileUpsert(
  files: StoredFile[],
  input: UpsertFileInput,
): { files: StoredFile[]; result: UpsertFileResult } {
  const byHash = files.find((f) => f.content_hash === input.content_hash);
  const byName = files.find((f) => f.file_name === input.file_name);
  const now = new Date().toISOString();

  if (byHash && byHash.file_name !== input.file_name) {
    return {
      files,
      result: {
        record: byHash,
        action: "skipped_duplicate",
        duplicateOf: byHash.file_name,
      },
    };
  }

  const existing = byHash ?? byName;

  if (existing) {
    const isUnchanged =
      existing.content_hash === input.content_hash &&
      existing.file_size === input.file_size &&
      existing.status === "completed";

    if (isUnchanged) {
      return {
        files,
        result: {
          record: existing,
          action: "skipped_duplicate",
          duplicateOf: existing.file_name,
        },
      };
    }

    const updated: StoredFile = {
      ...existing,
      file_name: input.file_name,
      file_type: input.file_type,
      file_size: input.file_size,
      storage_path: input.storage_path,
      content_hash: input.content_hash,
      status: "pending",
      chunk_count: 0,
      error_message: null,
      processed_at: null,
    };

    const next = files.map((f) => (f.id === existing.id ? updated : f));
    return {
      files: next,
      result: { record: updated, action: "updated" },
    };
  }

  const created: StoredFile = {
    id: randomUUID(),
    file_name: input.file_name,
    file_type: input.file_type,
    file_size: input.file_size,
    storage_path: input.storage_path,
    content_hash: input.content_hash,
    status: "pending",
    chunk_count: 0,
    error_message: null,
    created_at: now,
    processed_at: null,
  };

  return {
    files: [...files, created],
    result: { record: created, action: "created" },
  };
}
