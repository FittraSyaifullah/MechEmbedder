import { NextRequest, NextResponse } from "next/server";
import { deleteUploadedFile } from "@/lib/storage/delete-file";
import { getFileStore } from "@/lib/storage";

export async function GET() {
  try {
    const store = await getFileStore();
    const files = await store.listFiles();
    const stats = store.getStats(files);

    return NextResponse.json({
      files,
      stats,
      storageMode: store.mode,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list files";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const fileName =
      request.nextUrl.searchParams.get("fileName") ??
      ((await request.json().catch(() => null)) as { fileName?: string } | null)
        ?.fileName;

    if (!fileName) {
      return NextResponse.json({ error: "fileName is required" }, { status: 400 });
    }

    await deleteUploadedFile(fileName);

    const store = await getFileStore();
    const files = await store.listFiles();

    return NextResponse.json({
      deleted: fileName,
      files,
      stats: store.getStats(files),
      storageMode: store.mode,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete file";
    const status = message.startsWith("File not found") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
