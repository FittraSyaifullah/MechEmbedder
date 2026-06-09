"use client";

type JobSummary = {
  batchId: string;
  total: number;
  queued: number;
  running: number;
  completed: number;
  failed: number;
  cancelled?: number;
  progress: number;
  done: boolean;
};

type ProcessingJob = {
  id: string;
  file_name: string;
  status: string;
  stage: string;
  progress: number;
  error_message: string | null;
};

type JobProgressProps = {
  summary: JobSummary | null;
  jobs: ProcessingJob[];
  onCancel?: () => void;
  cancelling?: boolean;
};

export function JobProgress({ summary, jobs, onCancel, cancelling }: JobProgressProps) {
  if (!summary) return null;

  return (
    <section className="mb-6 rounded-xl border border-[var(--border)] bg-[var(--card)] p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-medium">Background processing</h2>
        <div className="flex items-center gap-3">
          <span className="text-sm text-[var(--muted)]">
            {summary.completed}/{summary.total} done
            {summary.failed > 0 && ` · ${summary.failed} failed`}
            {(summary.cancelled ?? 0) > 0 && ` · ${summary.cancelled} stopped`}
          </span>
          {onCancel && (summary.queued > 0 || summary.running > 0) && (
            <button
              type="button"
              onClick={onCancel}
              disabled={cancelling}
              className="rounded-lg border border-red-500/40 px-3 py-1 text-sm text-red-300 transition hover:bg-red-500/10 disabled:opacity-50"
            >
              {cancelling ? "Stopping..." : "Stop processing"}
            </button>
          )}
        </div>
      </div>

      <div className="mb-4 h-2 overflow-hidden rounded-full bg-[var(--border)]">
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
          style={{ width: `${summary.progress}%` }}
        />
      </div>

      <ul className="space-y-2">
        {jobs.map((job) => (
          <li
            key={job.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{job.file_name}</p>
              <p className="text-[var(--muted)] capitalize">
                {job.stage} · {job.progress}%
              </p>
              {job.error_message && (
                <p className="text-red-400">{job.error_message}</p>
              )}
            </div>
            <span
              className={`shrink-0 capitalize ${
                job.status === "completed"
                  ? "text-green-400"
                  : job.status === "failed"
                    ? "text-red-400"
                    : job.status === "cancelled"
                      ? "text-orange-300"
                      : job.status === "running"
                        ? "text-amber-400"
                        : "text-slate-400"
              }`}
            >
              {job.status}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
