export type FileStatus = "pending" | "processing" | "completed" | "failed";

export type StoredFile = {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  content_hash: string | null;
  status: FileStatus;
  chunk_count: number;
  error_message: string | null;
  created_at: string;
  processed_at: string | null;
};

export type StoredChunk = {
  id: string;
  file_name: string;
  file_type: string;
  chunk_index: number;
  content: string;
  embedding: number[];
  metadata: Record<string, unknown>;
  created_at: string;
};

export type FileStats = {
  totalFiles: number;
  embeddedFiles: number;
  totalChunks: number;
  pendingFiles: number;
  processingFiles: number;
  failedFiles: number;
};

export type UpsertFileInput = {
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  content_hash: string;
};

export type UpsertFileResult = {
  record: StoredFile;
  action: "created" | "updated" | "skipped_duplicate";
  duplicateOf?: string;
};

export type ChunkInput = {
  file_name: string;
  file_type: string;
  chunk_index: number;
  content: string;
  embedding: number[];
  metadata: Record<string, unknown>;
};

export type FileStore = {
  mode: "supabase" | "local";
  listFiles(): Promise<StoredFile[]>;
  getFileByName(fileName: string): Promise<StoredFile | null>;
  findByContentHash(contentHash: string): Promise<StoredFile | null>;
  upsertFile(input: UpsertFileInput): Promise<UpsertFileResult>;
  listPendingFiles(fileNames?: string[]): Promise<StoredFile[]>;
  updateFileStatus(
    fileName: string,
    update: Partial<
      Pick<StoredFile, "status" | "chunk_count" | "error_message" | "processed_at">
    >,
  ): Promise<void>;
  deleteChunksForFile(fileName: string): Promise<void>;
  deleteFile(fileName: string): Promise<void>;
  insertChunks(chunks: ChunkInput[]): Promise<void>;
  getStats(files: StoredFile[]): FileStats;
};
