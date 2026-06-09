import type { JobBatchSummary, ProcessingJob } from "./types";

export function buildBatchSummary(batchId: string, jobs: ProcessingJob[]): JobBatchSummary {
  const total = jobs.length;
  const queued = jobs.filter((j) => j.status === "queued").length;
  const running = jobs.filter((j) => j.status === "running").length;
  const completed = jobs.filter((j) => j.status === "completed").length;
  const failed = jobs.filter((j) => j.status === "failed").length;
  const cancelled = jobs.filter((j) => j.status === "cancelled").length;
  const progress =
    total === 0 ? 0 : Math.round(jobs.reduce((sum, job) => sum + job.progress, 0) / total);

  return {
    batchId,
    total,
    queued,
    running,
    completed,
    failed,
    cancelled,
    progress,
    done: total > 0 && queued === 0 && running === 0,
  };
}
