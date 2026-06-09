import { createServiceClient } from "../supabase";
import { buildFileStats } from "./stats";
import type { ChunkInput, FileStore, StoredFile, UpsertFileInput } from "./types";

function normalizeFile(file: StoredFile): StoredFile {
  return { ...file, content_hash: file.content_hash ?? null };
}

export function createSupabaseStore(): FileStore {
  return {
    mode: "supabase",

    async listFiles() {
      const supabase = createServiceClient();
      const { data, error } = await supabase
        .from("mech_uploaded_files")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw new Error(error.message);
      return (data ?? []).map(normalizeFile);
    },

    async getFileByName(fileName) {
      const supabase = createServiceClient();
      const { data, error } = await supabase
        .from("mech_uploaded_files")
        .select("*")
        .eq("file_name", fileName)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data ? normalizeFile(data) : null;
    },

    async findByContentHash(contentHash) {
      const supabase = createServiceClient();
      const { data, error } = await supabase
        .from("mech_uploaded_files")
        .select("*")
        .eq("content_hash", contentHash)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data ? normalizeFile(data) : null;
    },

    async upsertFile(input: UpsertFileInput) {
      const supabase = createServiceClient();
      const existingByHash = await this.findByContentHash(input.content_hash);
      const existingByName = await this.getFileByName(input.file_name);

      if (existingByHash && existingByHash.file_name !== input.file_name) {
        return {
          record: existingByHash,
          action: "skipped_duplicate" as const,
          duplicateOf: existingByHash.file_name,
        };
      }

      const existing = existingByHash ?? existingByName;

      if (
        existing &&
        existing.content_hash === input.content_hash &&
        existing.file_size === input.file_size &&
        existing.status === "completed"
      ) {
        return {
          record: existing,
          action: "skipped_duplicate" as const,
          duplicateOf: existing.file_name,
        };
      }

      const { data, error } = await supabase
        .from("mech_uploaded_files")
        .upsert(
          {
            file_name: input.file_name,
            file_type: input.file_type,
            file_size: input.file_size,
            storage_path: input.storage_path,
            content_hash: input.content_hash,
            status: "pending",
            chunk_count: 0,
            error_message: null,
            processed_at: null,
          },
          { onConflict: "file_name" },
        )
        .select("*")
        .single();

      if (error) throw new Error(error.message);

      return {
        record: normalizeFile(data),
        action: existing ? ("updated" as const) : ("created" as const),
      };
    },

    async listPendingFiles(fileNames?: string[]) {
      const supabase = createServiceClient();
      let query = supabase
        .from("mech_uploaded_files")
        .select("*")
        .in("status", ["pending", "failed"]);

      if (fileNames?.length) {
        query = query.in("file_name", fileNames);
      }

      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []).map(normalizeFile);
    },

    async updateFileStatus(fileName, update) {
      const supabase = createServiceClient();
      const { error } = await supabase
        .from("mech_uploaded_files")
        .update(update)
        .eq("file_name", fileName);

      if (error) throw new Error(error.message);
    },

    async deleteChunksForFile(fileName) {
      const supabase = createServiceClient();
      const { error } = await supabase
        .from("mech_document_chunks")
        .delete()
        .eq("file_name", fileName);

      if (error) throw new Error(error.message);
    },

    async deleteFile(fileName) {
      const supabase = createServiceClient();
      const { error } = await supabase
        .from("mech_uploaded_files")
        .delete()
        .eq("file_name", fileName);

      if (error) throw new Error(error.message);
    },

    async insertChunks(chunks: ChunkInput[]) {
      const supabase = createServiceClient();
      const { error } = await supabase
        .from("mech_document_chunks")
        .upsert(chunks, { onConflict: "file_name,chunk_index" });

      if (error) throw new Error(error.message);
    },

    getStats(files) {
      return buildFileStats(files);
    },
  };
}
