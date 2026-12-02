import "server-only";

import { acquireSourceLock, releaseSourceLock, writeJob } from "@/server/cache/jobs";
import { AppError } from "@/server/http/errors";
import { logger } from "@/server/logger";
import { bumpSpaceVersion } from "@/server/repositories/spaces";
import { markSourceFailed, markSourceReady } from "@/server/repositories/sources";

import { chunkSections } from "./chunker";
import type { Extracted } from "./extract";
import { deleteBySource, upsertChunks } from "./vector-store";

export interface IngestTask {
  jobId: string;
  userId: string;
  spaceId: string;
  sourceId: string;
  sourceType: "pdf" | "url" | "youtube" | "text";
  /** Loads and extracts the content. Runs inside the job so failures are reported on it. */
  load: () => Promise<Extracted>;
}

const MAX_CHUNKS = 2000;

/**
 * Extract → chunk → embed+upsert (Qdrant) → mark ready. Progress is published to Redis
 * for the UI to poll. Any failure marks the source failed and removes partial vectors.
 */
export async function runIngestion(task: IngestTask): Promise<void> {
  const { jobId, userId, spaceId, sourceId } = task;
  const log = logger.child({ jobId, sourceId, spaceId, userId });
  const report = (progress: number, message: string) =>
    writeJob({ id: jobId, userId, sourceId, status: "processing", progress, message });

  if (!(await acquireSourceLock(sourceId))) {
    log.warn("ingestion already running for source");
    return;
  }

  const started = Date.now();
  try {
    await report(5, "Reading the source");
    const extracted = await task.load();

    await report(20, "Splitting into passages");
    const chunks = chunkSections(extracted.sections);
    if (chunks.length === 0) throw new AppError("BAD_REQUEST", "No readable text found.");
    if (chunks.length > MAX_CHUNKS) {
      throw new AppError(
        "PAYLOAD_TOO_LARGE",
        `This source is too large (${chunks.length} passages; limit ${MAX_CHUNKS}).`,
      );
    }

    await upsertChunks(
      {
        user_id: userId,
        space_id: spaceId,
        source_id: sourceId,
        source_type: task.sourceType,
        title: extracted.title,
        url: extracted.url,
      },
      chunks,
      (done, total) => report(20 + Math.round((done / total) * 75), `Indexing ${done} of ${total} passages`),
    );

    await markSourceReady(sourceId, {
      title: extracted.title,
      pages: extracted.pages,
      chunkCount: chunks.length,
      url: extracted.url,
    });
    await bumpSpaceVersion(spaceId);
    await writeJob({ id: jobId, userId, sourceId, status: "ready", progress: 100, message: "Ready" });
    log.info("ingestion complete", { chunks: chunks.length, ms: Date.now() - started });
  } catch (err) {
    const message = err instanceof AppError ? err.message : "Something went wrong while processing this source.";
    log.error("ingestion failed", { err });
    await Promise.allSettled([
      markSourceFailed(sourceId, message),
      deleteBySource(userId, sourceId),
      writeJob({ id: jobId, userId, sourceId, status: "failed", progress: 100, error: message }),
    ]);
  } finally {
    await releaseSourceLock(sourceId);
  }
}
