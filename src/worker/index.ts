import { config } from "../lib/config";
import { runWithConcurrency } from "../lib/concurrency";
import { getJobStore } from "../lib/jobs";
import { runProcessingJob } from "../lib/process-job";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function pollAndProcess(): Promise<boolean> {
  const jobStore = await getJobStore();
  const jobs = await jobStore.claimQueuedJobs(config.fileConcurrency);

  if (jobs.length === 0) return false;

  console.log(`[worker] Processing ${jobs.length} job(s)...`);

  await runWithConcurrency(
    jobs.map((job) => async () => {
      console.log(`[worker] Start: ${job.file_name}`);
      try {
        await runProcessingJob(job);
        console.log(`[worker] Done: ${job.file_name}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Worker error";
        await jobStore.updateJob(job.id, {
          status: "failed",
          stage: "done",
          progress: 100,
          error_message: message,
          finished_at: new Date().toISOString(),
        });
        console.error(`[worker] Failed: ${job.file_name} — ${message}`);
      }
    }),
    jobs.length,
  );

  return true;
}

async function main(): Promise<void> {
  console.log("[worker] MechEmbedder background worker started");
  console.log(
    `[worker] fileConcurrency=${config.fileConcurrency}, pollMs=${config.workerPollMs}`,
  );

  while (true) {
    const processed = await pollAndProcess();
    if (!processed) {
      await sleep(config.workerPollMs);
    }
  }
}

main().catch((error) => {
  console.error("[worker] Fatal error:", error);
  process.exit(1);
});
