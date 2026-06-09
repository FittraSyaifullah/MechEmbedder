import { createLocalJobStore } from "./local-store";
import { createSupabaseJobStore } from "./supabase-store";
import type { JobStore } from "./types";
import { createServiceClient } from "../supabase";

let cachedJobStore: JobStore | null = null;

async function supabaseJobTableReady(): Promise<boolean> {
  try {
    const supabase = createServiceClient();
    const { error } = await supabase.from("mech_processing_jobs").select("id").limit(1);
    return !error;
  } catch {
    return false;
  }
}

export async function getJobStore(): Promise<JobStore> {
  if (cachedJobStore) return cachedJobStore;

  if (await supabaseJobTableReady()) {
    cachedJobStore = createSupabaseJobStore();
  } else {
    cachedJobStore = createLocalJobStore();
  }

  return cachedJobStore;
}

export function resetJobStoreCache(): void {
  cachedJobStore = null;
}
