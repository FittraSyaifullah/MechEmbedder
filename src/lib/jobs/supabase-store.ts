import { createServiceClient } from "../supabase";
import { buildBatchSummary } from "./summary";
import type { EnqueueJobInput, JobStore, ProcessingJob } from "./types";

export function createSupabaseJobStore(): JobStore {
  return {
    mode: "supabase",

    async enqueueJobs(inputs: EnqueueJobInput[]) {
      const supabase = createServiceClient();
      const rows = inputs.map((input) => ({
        batch_id: input.batch_id,
        file_name: input.file_name,
        file_type: input.file_type,
        storage_path: input.storage_path,
        status: "queued",
        stage: "queued",
        progress: 0,
        chunk_count: 0,
        error_message: null,
      }));

      const { data, error } = await supabase
        .from("mech_processing_jobs")
        .insert(rows)
        .select("*");

      if (error) throw new Error(error.message);
      return data ?? [];
    },

    async listJobs(batchId) {
      const supabase = createServiceClient();
      let query = supabase
        .from("mech_processing_jobs")
        .select("*")
        .order("created_at", { ascending: false });

      if (batchId) query = query.eq("batch_id", batchId);

      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return data ?? [];
    },

    async listActiveJobs() {
      const supabase = createServiceClient();
      const { data, error } = await supabase
        .from("mech_processing_jobs")
        .select("*")
        .in("status", ["queued", "running"])
        .order("created_at", { ascending: true });

      if (error) throw new Error(error.message);
      return data ?? [];
    },

    async claimQueuedJobs(limit) {
      const supabase = createServiceClient();
      const { data: queued, error } = await supabase
        .from("mech_processing_jobs")
        .select("*")
        .eq("status", "queued")
        .order("created_at", { ascending: true })
        .limit(limit);

      if (error) throw new Error(error.message);
      if (!queued?.length) return [];

      const now = new Date().toISOString();
      const claimed: ProcessingJob[] = [];

      for (const job of queued) {
        const { data, error: claimError } = await supabase
          .from("mech_processing_jobs")
          .update({
            status: "running",
            stage: "parsing",
            progress: 5,
            started_at: now,
          })
          .eq("id", job.id)
          .eq("status", "queued")
          .select("*")
          .maybeSingle();

        if (!claimError && data) claimed.push(data);
      }

      return claimed;
    },

    async updateJob(id, update) {
      const supabase = createServiceClient();
      const { error } = await supabase
        .from("mech_processing_jobs")
        .update(update)
        .eq("id", id);

      if (error) throw new Error(error.message);
    },

    async getBatchSummary(batchId) {
      const jobs = await this.listJobs(batchId);
      return buildBatchSummary(batchId, jobs);
    },

    async getJobById(id) {
      const supabase = createServiceClient();
      const { data, error } = await supabase
        .from("mech_processing_jobs")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data ?? null;
    },
  };
}
