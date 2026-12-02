import "server-only";

import { keys, ttl } from "./keys";
import { getJson, redis, safely, setJson } from "./redis";

export type JobStatus = "queued" | "processing" | "ready" | "failed";

export interface JobState {
  id: string;
  userId: string;
  sourceId: string;
  status: JobStatus;
  /** 0–100 */
  progress: number;
  message?: string;
  error?: string;
  updatedAt: number;
}

export async function writeJob(state: Omit<JobState, "updatedAt">): Promise<void> {
  await setJson(keys.job(state.id), { ...state, updatedAt: Date.now() }, ttl.job);
}

export async function readJob(jobId: string): Promise<JobState | null> {
  return getJson<JobState>(keys.job(jobId));
}

/**
 * `SET NX` lock so the same source is never ingested twice concurrently.
 * Returns false if another worker holds it.
 */
export async function acquireSourceLock(sourceId: string): Promise<boolean> {
  return safely(
    "lock.acquire",
    async () => (await redis().set(keys.sourceLock(sourceId), 1, { nx: true, ex: ttl.sourceLock })) === "OK",
    true,
  );
}

export async function releaseSourceLock(sourceId: string): Promise<void> {
  await safely("lock.release", () => redis().del(keys.sourceLock(sourceId)), 0);
}
