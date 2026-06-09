import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { randomUUID } from "crypto";
import fs from "fs/promises";
import { config } from "@/lib/config";
import { hashFileContent } from "@/lib/content-hash";
import { ensureUploadDir } from "@/lib/process-file";
import { getMimeCategory, isAcceptedFile } from "@/lib/file-types";
import { getFileStore } from "@/lib/storage";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const files = formData.getAll("files");

    if (files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    const uploadDir = await ensureUploadDir(config.uploadDir);
    const store = await getFileStore();
    const uploaded: Array<{
      fileName: string;
      id: string;
      status: string;
      action: string;
      duplicateOf?: string;
    }> = [];
    let skippedDuplicates = 0;

    for (const entry of files) {
      if (!(entry instanceof File)) continue;

      const fileName = entry.name;

      if (!isAcceptedFile(fileName)) {
        return NextResponse.json(
          { error: `Unsupported file type: ${fileName}` },
          { status: 400 },
        );
      }

      const buffer = Buffer.from(await entry.arrayBuffer());
      const contentHash = hashFileContent(buffer);

      const existingByHash = await store.findByContentHash(contentHash);
      if (
        existingByHash &&
        (existingByHash.file_name !== fileName || existingByHash.status === "completed")
      ) {
        if (existingByHash.file_name === fileName && existingByHash.status === "completed") {
          skippedDuplicates += 1;
          uploaded.push({
            fileName: existingByHash.file_name,
            id: existingByHash.id,
            status: existingByHash.status,
            action: "skipped_duplicate",
            duplicateOf: existingByHash.file_name,
          });
          continue;
        }

        if (existingByHash.file_name !== fileName) {
          skippedDuplicates += 1;
          uploaded.push({
            fileName,
            id: existingByHash.id,
            status: existingByHash.status,
            action: "skipped_duplicate",
            duplicateOf: existingByHash.file_name,
          });
          continue;
        }
      }

      const safeName = `${randomUUID()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const storagePath = path.join(uploadDir, safeName);
      await fs.writeFile(storagePath, buffer);

      const result = await store.upsertFile({
        file_name: fileName,
        file_type: getMimeCategory(fileName),
        file_size: entry.size,
        storage_path: storagePath,
        content_hash: contentHash,
      });

      if (result.action === "skipped_duplicate") {
        await fs.unlink(storagePath).catch(() => undefined);
        skippedDuplicates += 1;
      }

      uploaded.push({
        fileName: result.record.file_name,
        id: result.record.id,
        status: result.record.status,
        action: result.action,
        duplicateOf: result.duplicateOf,
      });
    }

    const created = uploaded.filter((f) => f.action === "created").length;
    const updated = uploaded.filter((f) => f.action === "updated").length;

    return NextResponse.json({
      uploaded,
      storageMode: store.mode,
      summary: {
        created,
        updated,
        skippedDuplicates,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
