import fs from "fs/promises";
import path from "path";
import { config } from "./config";
import { runWithConcurrency } from "./concurrency";
import { buildChunkContextPrefix, buildEmbeddingText } from "./chunk-context";
import { buildDocumentChunks, type TextChunk } from "./chunking";
import { embedTexts, type EmbedStats } from "./embeddings";
import { parseFile } from "./parsers";
import { getFileStore } from "./storage";
import type { ChunkInput } from "./storage/types";

export type ProcessStage = "parsing" | "chunking" | "embedding" | "storing" | "done";

export type ProcessProgress = {
  stage: ProcessStage;
  progress: number;
  chunkCount?: number;
};

export type ProcessResult = {
  fileName: string;
  status: "completed" | "failed" | "cancelled";
  chunkCount: number;
  error?: string;
  embedStats?: EmbedStats;
};

export class ProcessingCancelledError extends Error {
  constructor() {
    super("Cancelled by user");
    this.name = "ProcessingCancelledError";
  }
}

function buildBatches<T>(items: T[], batchSize: number): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += batchSize) {
    batches.push(items.slice(i, i + batchSize));
  }
  return batches;
}

async function embedAndStoreChunks(
  fileName: string,
  fileType: string,
  chunks: TextChunk[],
  baseMetadata: Record<string, unknown>,
  onProgress?: (progress: ProcessProgress) => Promise<void> | void,
  embedStats?: EmbedStats,
  isCancelled?: () => Promise<boolean>,
): Promise<number> {
  const store = await getFileStore();
  const batches = buildBatches(chunks, config.embedBatchSize);
  let completedBatches = 0;

  const counts = await runWithConcurrency(
    batches.map((batch, batchIndex) => async () => {
      if (await isCancelled?.()) throw new ProcessingCancelledError();

      const batchOffset = batchIndex * config.embedBatchSize;
      await onProgress?.({
        stage: "embedding",
        progress: 30 + Math.round((completedBatches / batches.length) * 60),
        chunkCount: chunks.length,
      });

      const embedInputs = batch.map((chunk, index) => {
        const chunkIndex = batchOffset + index;
        if (!config.embedContextPrefix) return chunk.content;

        const chunkMetadata = { ...baseMetadata, ...chunk.metadata };
        const prefix = buildChunkContextPrefix({
          fileName,
          fileType,
          metadata: chunkMetadata,
          chunkIndex,
          totalChunks: chunks.length,
        });
        return buildEmbeddingText(prefix, chunk.content);
      });

      const embeddings = await embedTexts(embedInputs, embedStats);

      const rows: ChunkInput[] = batch.map((chunk, index) => {
        const chunkIndex = batchOffset + index;
        const chunkMetadata = { ...baseMetadata, ...chunk.metadata };
        const contextPrefix = config.embedContextPrefix
          ? buildChunkContextPrefix({
              fileName,
              fileType,
              metadata: chunkMetadata,
              chunkIndex,
              totalChunks: chunks.length,
            })
          : null;

        return {
          file_name: fileName,
          file_type: fileType,
          chunk_index: chunkIndex,
          content: chunk.content,
          embedding: embeddings[index],
          metadata: {
            ...chunkMetadata,
            chunkIndex,
            totalChunks: chunks.length,
            contextPrefixed: config.embedContextPrefix,
            contextPrefix,
          },
        };
      });

      await onProgress?.({
        stage: "storing",
        progress: 30 + Math.round(((completedBatches + 0.5) / batches.length) * 60),
        chunkCount: chunks.length,
      });

      await store.insertChunks(rows);
      completedBatches += 1;

      await onProgress?.({
        stage: "storing",
        progress: 30 + Math.round((completedBatches / batches.length) * 60),
        chunkCount: chunks.length,
      });

      return rows.length;
    }),
    config.embedConcurrency,
  );

  return counts.reduce((sum, count) => sum + count, 0);
}

export async function processFile(
  storagePath: string,
  fileName: string,
  fileType: string,
  onProgress?: (progress: ProcessProgress) => Promise<void> | void,
  isCancelled?: () => Promise<boolean>,
): Promise<ProcessResult> {
  const store = await getFileStore();
  const existing = await store.getFileByName(fileName);

  if (existing?.status === "completed" && existing.chunk_count > 0) {
    await onProgress?.({ stage: "done", progress: 100, chunkCount: existing.chunk_count });
    return {
      fileName,
      status: "completed",
      chunkCount: existing.chunk_count,
    };
  }

  await store.updateFileStatus(fileName, {
    status: "processing",
    error_message: null,
  });

  try {
    if (await isCancelled?.()) throw new ProcessingCancelledError();

    await onProgress?.({ stage: "parsing", progress: 10 });
    const parsed = await parseFile(storagePath, fileName);

    if (await isCancelled?.()) throw new ProcessingCancelledError();

    await onProgress?.({ stage: "chunking", progress: 20 });
    const usePageChunking = config.pdfPageChunking && fileType === "pdf";
    const chunks = buildDocumentChunks(parsed.text, parsed.pages, usePageChunking);

    if (chunks.length === 0) {
      throw new Error("No extractable text found in file");
    }

    await store.deleteChunksForFile(fileName);

    const embedStats: EmbedStats = {
      requested: 0,
      cacheHits: 0,
      cacheMisses: 0,
    };

    const insertedCount = await embedAndStoreChunks(
      fileName,
      fileType,
      chunks,
      {
        ...parsed.metadata,
        pageChunking: usePageChunking && Boolean(parsed.pages?.length),
        semanticChunking: config.semanticChunking,
      },
      onProgress,
      embedStats,
      isCancelled,
    );

    await store.updateFileStatus(fileName, {
      status: "completed",
      chunk_count: insertedCount,
      processed_at: new Date().toISOString(),
      error_message: null,
    });

    await onProgress?.({ stage: "done", progress: 100, chunkCount: insertedCount });

    return {
      fileName,
      status: "completed",
      chunkCount: insertedCount,
      embedStats,
    };
  } catch (error) {
    if (error instanceof ProcessingCancelledError) {
      return {
        fileName,
        status: "cancelled",
        chunkCount: 0,
        error: error.message,
      };
    }

    const message = error instanceof Error ? error.message : "Unknown processing error";

    await store.updateFileStatus(fileName, {
      status: "failed",
      error_message: message,
      processed_at: new Date().toISOString(),
    });

    return {
      fileName,
      status: "failed",
      chunkCount: 0,
      error: message,
    };
  }
}

export async function ensureUploadDir(uploadDir: string): Promise<string> {
  const resolved = path.resolve(process.cwd(), uploadDir);
  await fs.mkdir(resolved, { recursive: true });
  return resolved;
}
