import { NextRequest, NextResponse } from "next/server";
import { getJobStore } from "@/lib/jobs";

export async function GET(request: NextRequest) {
  try {
    const batchId = request.nextUrl.searchParams.get("batchId") ?? undefined;
    const jobStore = await getJobStore();
    const jobs = await jobStore.listJobs(batchId);
    const summary = batchId ? await jobStore.getBatchSummary(batchId) : null;

    return NextResponse.json({
      jobs,
      summary,
      storageMode: jobStore.mode,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list jobs";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
