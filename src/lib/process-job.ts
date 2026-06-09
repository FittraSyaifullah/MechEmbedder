import { isJobCancelled } from "./jobs/cancel";
import { processFile, type ProcessProgress } from "./process-file";
import { getJobStore } from "./jobs";
import type { ProcessingJob } from "./jobs/types";

export async function runProcessingJob(job: ProcessingJob): Promise<void> {
  const jobStore = await getJobStore();

  if (await isJobCancelled(job.id)) return;

  const report = async (progress: ProcessProgress) => {
    if (await isJobCancelled(job.id)) return;

    await jobStore.updateJob(job.id, {
      stage: progress.stage,
      progress: progress.progress,
      chunk_count: progress.chunkCount ?? job.chunk_count,
    });
  };

  const result = await processFile(
    job.storage_path,
    job.file_name,
    job.file_type,
    report,
    () => isJobCancelled(job.id),
  );

  if (await isJobCancelled(job.id)) return;

  if (result.status === "cancelled") return;

  if (result.status === "completed") {
    if (result.embedStats) {
      console.log(
        `[embed-cache] ${job.file_name}: ${result.embedStats.cacheHits} hits, ${result.embedStats.cacheMisses} misses`,
      );
    }

    await jobStore.updateJob(job.id, {
      status: "completed",
      stage: "done",
      progress: 100,
      chunk_count: result.chunkCount,
      error_message: null,
      finished_at: new Date().toISOString(),
    });
    return;
  }

  await jobStore.updateJob(job.id, {
    status: "failed",
    stage: "done",
    progress: 100,
    chunk_count: 0,
    error_message: result.error ?? "Processing failed",
    finished_at: new Date().toISOString(),
  });
}
