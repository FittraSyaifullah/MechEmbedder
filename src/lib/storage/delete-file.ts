import fs from "fs/promises";
import { cancelJobsForFile } from "../jobs/cancel";
import { getFileStore } from "./index";

export async function deleteUploadedFile(fileName: string): Promise<void> {
  const store = await getFileStore();
  const file = await store.getFileByName(fileName);

  if (!file) {
    throw new Error(`File not found: ${fileName}`);
  }

  await cancelJobsForFile(fileName);
  await store.deleteChunksForFile(fileName);
  await store.deleteFile(fileName);

  try {
    await fs.unlink(file.storage_path);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") throw error;
  }
}
