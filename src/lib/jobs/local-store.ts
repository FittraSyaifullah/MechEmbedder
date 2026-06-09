import fs from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { buildBatchSummary } from "./summary";
import type { JobStore, ProcessingJob } from "./types";

const DATA_DIR = path.resolve(process.cwd(), "data");
const JOBS_PATH = path.join(DATA_DIR, "mech_processing_jobs.json");

async function readJobs(): Promise<ProcessingJob[]> {
  try {
    const raw = await fs.readFile(JOBS_PATH, "utf-8");
    return JSON.parse(raw) as ProcessingJob[];
  } catch {
    return [];
  }
}

async function writeJobs(jobs: ProcessingJob[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(JOBS_PATH, JSON.stringify(jobs, null, 2), "utf-8");
}

export function createLocalJobStore(): JobStore {
  return {
    mode: "local",

    async enqueueJobs(inputs) {
      const jobs = await readJobs();
      const now = new Date().toISOString();
      const created = inputs.map((input) => ({
        id: randomUUID(),
        batch_id: input.batch_id,
        file_name: input.file_name,
        file_type: input.file_type,
        storage_path: input.storage_path,
        status: "queued" as const,
        stage: "queued" as const,
        progress: 0,
        chunk_count: 0,
        error_message: null,
        created_at: now,
        started_at: null,
        finished_at: null,
      }));

      await writeJobs([...jobs, ...created]);
      return created;
    },

    async listJobs(batchId) {
      const jobs = await readJobs();
      const filtered = batchId ? jobs.filter((j) => j.batch_id === batchId) : jobs;
      return filtered.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    },

    async listActiveJobs() {
      const jobs = await readJobs();
      return jobs.filter((j) => j.status === "queued" || j.status === "running");
    },

    async claimQueuedJobs(limit) {
      const jobs = await readJobs();
      const now = new Date().toISOString();
      let claimed = 0;

      const next = jobs.map((job) => {
        if (claimed >= limit || job.status !== "queued") return job;
        claimed += 1;
        return {
          ...job,
          status: "running" as const,
          stage: "parsing" as const,
          progress: 5,
          started_at: now,
        };
      });

      await writeJobs(next);
      return next.filter((j) => j.status === "running" && j.started_at === now);
    },

    async updateJob(id, update) {
      const jobs = await readJobs();
      const index = jobs.findIndex((j) => j.id === id);
      if (index < 0) return;
      jobs[index] = { ...jobs[index], ...update };
      await writeJobs(jobs);
    },

    async getBatchSummary(batchId) {
      const jobs = await this.listJobs(batchId);
      return buildBatchSummary(batchId, jobs);
    },

    async getJobById(id) {
      const jobs = await readJobs();
      return jobs.find((job) => job.id === id) ?? null;
    },
  };
}
