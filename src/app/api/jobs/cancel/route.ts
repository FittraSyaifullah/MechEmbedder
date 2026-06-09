import { NextRequest, NextResponse } from "next/server";
import { cancelBatch, cancelJob, cancelJobsForFile } from "@/lib/jobs/cancel";
import { getJobStore } from "@/lib/jobs";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      batchId?: string;
      jobId?: string;
      fileName?: string;
    };

    const { batchId, jobId, fileName } = body;
    let cancelled = 0;

    if (jobId) {
      cancelled = (await cancelJob(jobId)) ? 1 : 0;
    } else if (batchId) {
      cancelled = await cancelBatch(batchId);
    } else if (fileName) {
      cancelled = await cancelJobsForFile(fileName);
    } else {
      return NextResponse.json(
        { error: "Provide batchId, jobId, or fileName" },
        { status: 400 },
      );
    }

    const jobStore = await getJobStore();
    const summary = batchId ? await jobStore.getBatchSummary(batchId) : null;
    const jobs = batchId ? await jobStore.listJobs(batchId) : null;

    return NextResponse.json({
      cancelled,
      summary,
      jobs,
      message:
        cancelled > 0
          ? `Stopped ${cancelled} job(s)`
          : "No active jobs to stop",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to cancel jobs";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
