import { getFileStore } from "../storage";
import { getJobStore } from "./index";
import type { ProcessingJob } from "./types";

const CANCEL_MESSAGE = "Cancelled by user";

function isActive(job: ProcessingJob): boolean {
  return job.status === "queued" || job.status === "running";
}

async function markCancelled(job: ProcessingJob): Promise<boolean> {
  const jobStore = await getJobStore();
  const fileStore = await getFileStore();
  const now = new Date().toISOString();

  await jobStore.updateJob(job.id, {
    status: "cancelled",
    stage: "done",
    progress: job.progress,
    error_message: CANCEL_MESSAGE,
    finished_at: now,
  });

  const file = await fileStore.getFileByName(job.file_name);
  if (file?.status === "processing") {
    await fileStore.updateFileStatus(job.file_name, {
      status: "pending",
      error_message: CANCEL_MESSAGE,
    });
  }

  return true;
}

export async function cancelJob(jobId: string): Promise<boolean> {
  const jobStore = await getJobStore();
  const job = await jobStore.getJobById(jobId);
  if (!job || !isActive(job)) return false;
  return markCancelled(job);
}

export async function cancelJobsForFile(fileName: string): Promise<number> {
  const jobStore = await getJobStore();
  const jobs = await jobStore.listJobs();
  const active = jobs.filter((job) => job.file_name === fileName && isActive(job));

  let cancelled = 0;
  for (const job of active) {
    if (await markCancelled(job)) cancelled += 1;
  }

  return cancelled;
}

export async function cancelBatch(batchId: string): Promise<number> {
  const jobStore = await getJobStore();
  const jobs = await jobStore.listJobs(batchId);
  const active = jobs.filter(isActive);

  let cancelled = 0;
  for (const job of active) {
    if (await markCancelled(job)) cancelled += 1;
  }

  return cancelled;
}

export async function isJobCancelled(jobId: string): Promise<boolean> {
  const jobStore = await getJobStore();
  const job = await jobStore.getJobById(jobId);
  return job?.status === "cancelled";
}
