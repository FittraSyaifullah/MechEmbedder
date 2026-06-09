import fs from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { buildFileStats } from "./stats";
import { resolveFileUpsert } from "./dedup";
import type {
  ChunkInput,
  FileStore,
  StoredChunk,
  StoredFile,
  UpsertFileInput,
} from "./types";

const DATA_DIR = path.resolve(process.cwd(), "data");
const FILES_PATH = path.join(DATA_DIR, "mech_uploaded_files.json");
const CHUNKS_PATH = path.join(DATA_DIR, "mech_document_chunks.json");

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(filePath: string, value: T): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(filePath, JSON.stringify(value, null, 2), "utf-8");
}

function normalizeFile(file: StoredFile): StoredFile {
  return { ...file, content_hash: file.content_hash ?? null };
}

export function createLocalStore(): FileStore {
  return {
    mode: "local",

    async listFiles() {
      const files = (await readJson<StoredFile[]>(FILES_PATH, [])).map(normalizeFile);
      return files.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    },

    async getFileByName(fileName) {
      const files = await this.listFiles();
      return files.find((f) => f.file_name === fileName) ?? null;
    },

    async findByContentHash(contentHash) {
      const files = await this.listFiles();
      return files.find((f) => f.content_hash === contentHash) ?? null;
    },

    async upsertFile(input: UpsertFileInput) {
      const files = (await readJson<StoredFile[]>(FILES_PATH, [])).map(normalizeFile);
      const { files: next, result } = resolveFileUpsert(files, input);
      if (result.action !== "skipped_duplicate") {
        await writeJson(FILES_PATH, next);
      }
      return result;
    },

    async listPendingFiles(fileNames?: string[]) {
      const files = await this.listFiles();
      return files.filter((file) => {
        const pending = file.status === "pending" || file.status === "failed";
        if (!pending) return false;
        if (!fileNames?.length) return true;
        return fileNames.includes(file.file_name);
      });
    },

    async updateFileStatus(fileName, update) {
      const files = (await readJson<StoredFile[]>(FILES_PATH, [])).map(normalizeFile);
      const index = files.findIndex((f) => f.file_name === fileName);
      if (index < 0) return;

      files[index] = { ...files[index], ...update };
      await writeJson(FILES_PATH, files);
    },

    async deleteChunksForFile(fileName) {
      const chunks = await readJson<StoredChunk[]>(CHUNKS_PATH, []);
      const next = chunks.filter((chunk) => chunk.file_name !== fileName);
      await writeJson(CHUNKS_PATH, next);
    },

    async deleteFile(fileName) {
      const files = (await readJson<StoredFile[]>(FILES_PATH, [])).map(normalizeFile);
      const next = files.filter((file) => file.file_name !== fileName);
      await writeJson(FILES_PATH, next);
    },

    async insertChunks(chunks: ChunkInput[]) {
      const existing = await readJson<StoredChunk[]>(CHUNKS_PATH, []);
      const now = new Date().toISOString();
      const byKey = new Map(
        existing.map((chunk) => [`${chunk.file_name}:${chunk.chunk_index}`, chunk]),
      );

      for (const chunk of chunks) {
        byKey.set(`${chunk.file_name}:${chunk.chunk_index}`, {
          id: randomUUID(),
          ...chunk,
          created_at: now,
        });
      }

      await writeJson(CHUNKS_PATH, [...byKey.values()]);
    },

    getStats(files) {
      return buildFileStats(files);
    },
  };
}
