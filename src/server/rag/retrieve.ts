import "server-only";

import { hashOf, keys, normalizeQuery, ttl } from "@/server/cache/keys";
import { cached } from "@/server/cache/redis";
import { spaceVersions } from "@/server/repositories/spaces";

import { hybridSearch, type RetrievedChunk } from "./vector-store";

/**
 * ColBERT max-sim scores are sums over query tokens, so their scale depends on query length.
 * We therefore filter relative to the best hit: anything under this fraction of it is dropped.
 * Tune against a small set of real questions with known answers.
 */
export const RELATIVE_CUTOFF = 0.55;

export interface RetrieveInput {
  userId: string;
  query: string;
  /** Empty = all of the user's Spaces. */
  spaceIds: string[];
  limit?: number;
}

/**
 * Retrieval with a short Redis cache. The key includes every Space's version,
 * so adding or removing a source invalidates cached results automatically.
 */
export async function retrieve({ userId, query, spaceIds, limit = 6 }: RetrieveInput): Promise<RetrievedChunk[]> {
  // "All spaces" has no single version to key on, so it is not cached.
  if (spaceIds.length === 0) {
    return filterRelevant(await hybridSearch({ userId, query, limit }));
  }

  const versions = await spaceVersions(userId, spaceIds);
  const key = keys.retrieval(hashOf(userId), hashOf(versions), hashOf(normalizeQuery(query), limit));

  const { value } = await cached(key, ttl.retrieval, async () =>
    filterRelevant(await hybridSearch({ userId, query, spaceIds, limit })),
  );
  return value;
}

export function filterRelevant(chunks: RetrievedChunk[]): RetrievedChunk[] {
  const top = chunks[0]?.score ?? 0;
  if (top <= 0) return [];
  return chunks.filter((c) => c.score >= top * RELATIVE_CUTOFF);
}
