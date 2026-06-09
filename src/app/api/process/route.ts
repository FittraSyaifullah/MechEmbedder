import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getJobStore } from "@/lib/jobs";
import { getFileStore } from "@/lib/storage";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { fileNames?: string[] };
    const fileStore = await getFileStore();
    const jobStore = await getJobStore();
    const files = await fileStore.listPendingFiles(body.fileNames);

    if (!files.length) {
      return NextResponse.json({
        message: "No pending files to process",
        batchId: null,
        jobs: [],
        storageMode: fileStore.mode,
      });
    }

    const batchId = randomUUID();
    const jobs = await jobStore.enqueueJobs(
      files.map((file) => ({
        batch_id: batchId,
        file_name: file.file_name,
        file_type: file.file_type,
        storage_path: file.storage_path,
      })),
    );

    return NextResponse.json({
      message: `Queued ${jobs.length} file(s) for background processing`,
      batchId,
      jobs,
      storageMode: fileStore.mode,
      jobStorageMode: jobStore.mode,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to queue jobs";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
