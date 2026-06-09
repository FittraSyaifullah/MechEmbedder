import { createClient } from "@supabase/supabase-js";
import { config } from "./config";

export function createServiceClient() {
  if (!config.supabaseUrl || !config.supabaseServiceKey) {
    throw new Error("Supabase URL and service role key are required");
  }

  return createClient(config.supabaseUrl, config.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type DocumentChunk = {
  id: string;
  file_name: string;
  file_type: string;
  chunk_index: number;
  content: string;
  embedding: number[];
  metadata: Record<string, unknown>;
  created_at: string;
};

export type UploadedFile = {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  status: "pending" | "processing" | "completed" | "failed";
  chunk_count: number;
  error_message: string | null;
  created_at: string;
  processed_at: string | null;
};
