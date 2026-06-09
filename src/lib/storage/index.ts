import { createLocalStore } from "./local-store";
import { createSupabaseStore } from "./supabase-store";
import type { FileStore } from "./types";
import { createServiceClient } from "../supabase";

let cachedStore: FileStore | null = null;

async function supabaseTablesReady(): Promise<boolean> {
  try {
    const supabase = createServiceClient();
    const { error } = await supabase.from("mech_uploaded_files").select("id").limit(1);
    return !error;
  } catch {
    return false;
  }
}

export async function getFileStore(): Promise<FileStore> {
  if (cachedStore) return cachedStore;

  if (await supabaseTablesReady()) {
    cachedStore = createSupabaseStore();
  } else {
    cachedStore = createLocalStore();
  }

  return cachedStore;
}

export function resetFileStoreCache(): void {
  cachedStore = null;
}
