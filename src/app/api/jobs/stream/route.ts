import { NextRequest } from "next/server";
import { getJobStore } from "@/lib/jobs";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const batchId = request.nextUrl.searchParams.get("batchId");

  if (!batchId) {
    return new Response("batchId is required", { status: 400 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const jobStore = await getJobStore();

      const send = async () => {
        const jobs = await jobStore.listJobs(batchId);
        const summary = await jobStore.getBatchSummary(batchId);
        const payload = JSON.stringify({ jobs, summary });
        controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        return summary.done;
      };

      try {
        let done = await send();
        while (!done) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          done = await send();
        }
        controller.close();
      } catch (error) {
        const message = error instanceof Error ? error.message : "Stream error";
        controller.enqueue(encoder.encode(`event: error\ndata: ${message}\n\n`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
