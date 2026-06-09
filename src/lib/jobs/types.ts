export type JobStatus = "queued" | "running" | "completed" | "failed" | "cancelled";
export type JobStage = "queued" | "parsing" | "chunking" | "embedding" | "storing" | "done";

export type ProcessingJob = {
  id: string;
  batch_id: string;
  file_name: string;
  file_type: string;
  storage_path: string;
  status: JobStatus;
  stage: JobStage;
  progress: number;
  chunk_count: number;
  error_message: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};

export type JobBatchSummary = {
  batchId: string;
  total: number;
  queued: number;
  running: number;
  completed: number;
  failed: number;
  cancelled: number;
  progress: number;
  done: boolean;
};

export type EnqueueJobInput = {
  batch_id: string;
  file_name: string;
  file_type: string;
  storage_path: string;
};

export type JobStore = {
  mode: "supabase" | "local";
  enqueueJobs(inputs: EnqueueJobInput[]): Promise<ProcessingJob[]>;
  listJobs(batchId?: string): Promise<ProcessingJob[]>;
  listActiveJobs(): Promise<ProcessingJob[]>;
  claimQueuedJobs(limit: number): Promise<ProcessingJob[]>;
  updateJob(
    id: string,
    update: Partial<
      Pick<
        ProcessingJob,
        | "status"
        | "stage"
        | "progress"
        | "chunk_count"
        | "error_message"
        | "started_at"
        | "finished_at"
      >
    >,
  ): Promise<void>;
  getBatchSummary(batchId: string): Promise<JobBatchSummary>;
  getJobById(id: string): Promise<ProcessingJob | null>;
};
