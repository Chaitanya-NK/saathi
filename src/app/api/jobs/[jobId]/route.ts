import { idSchema } from "@/lib/api-schemas";
import { readJob } from "@/server/cache/jobs";
import { notFound } from "@/server/http/errors";
import { authedRoute, json, parseWith } from "@/server/http/route";

type Params = { jobId: string };

export const GET = authedRoute<Params>(async ({ user, params }) => {
  const jobId = parseWith(idSchema, params.jobId);
  const job = await readJob(jobId);
  // Another user's job is reported as missing, not forbidden, to avoid leaking ids.
  if (!job || job.userId !== user.id) throw notFound("Job");
  const publicJob = {
    id: job.id,
    sourceId: job.sourceId,
    status: job.status,
    progress: job.progress,
    message: job.message,
    error: job.error,
  };
  return json({ job: publicJob }, { headers: { "cache-control": "no-store" } });
});
