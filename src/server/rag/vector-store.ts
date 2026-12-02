import "server-only";

import { QdrantClient } from "@qdrant/js-client-rest";

import { env } from "@/server/env";
import { upstreamUnavailable } from "@/server/http/errors";
import { logger } from "@/server/logger";

import type { Chunk } from "./chunker";

/**
 * Qdrant with Cloud Inference: we send raw text plus a model name and Qdrant embeds it.
 * Three named vectors per chunk: dense (semantic), bm25 (keyword, sparse), colbert (rerank).
 */

export interface ChunkPayload {
  user_id: string;
  space_id: string;
  source_id: string;
  source_type: "pdf" | "url" | "youtube" | "text";
  title: string;
  url: string | null;
  page: number | null;
  heading: string | null;
  chunk_index: number;
  text: string;
}

export interface RetrievedChunk extends ChunkPayload {
  id: string;
  score: number;
}

let client: QdrantClient | undefined;

export function qdrant(): QdrantClient {
  client ??= new QdrantClient({
    url: env().QDRANT_URL,
    apiKey: env().QDRANT_API_KEY,
    timeout: 15_000,
    checkCompatibility: false,
  });
  return client;
}

const doc = (text: string, model: string) => ({ text, model });

export async function upsertChunks(
  base: Omit<ChunkPayload, "page" | "heading" | "chunk_index" | "text">,
  chunks: Chunk[],
  onProgress?: (done: number, total: number) => Promise<void> | void,
): Promise<void> {
  const e = env();
  const BATCH = 32;
  for (let i = 0; i < chunks.length; i += BATCH) {
    const batch = chunks.slice(i, i + BATCH);
    await qdrant().upsert(e.QDRANT_COLLECTION, {
      wait: true,
      points: batch.map((chunk) => {
        // Title + heading give the embedding context the raw chunk lacks.
        const embedText = [base.title, chunk.heading, chunk.text].filter(Boolean).join("\n");
        return {
          id: crypto.randomUUID(),
          vector: {
            dense: doc(embedText, e.QDRANT_DENSE_MODEL),
            bm25: doc(embedText, e.QDRANT_SPARSE_MODEL),
            colbert: doc(chunk.text, e.QDRANT_RERANK_MODEL),
          },
          payload: {
            ...base,
            page: chunk.page,
            heading: chunk.heading,
            chunk_index: chunk.index,
            text: chunk.text,
          } satisfies ChunkPayload,
        };
      }),
    });
    await onProgress?.(Math.min(i + BATCH, chunks.length), chunks.length);
  }
}

export async function deleteBySource(userId: string, sourceId: string): Promise<void> {
  await qdrant().delete(env().QDRANT_COLLECTION, {
    wait: true,
    filter: {
      must: [
        { key: "user_id", match: { value: userId } },
        { key: "source_id", match: { value: sourceId } },
      ],
    },
  });
}

export async function deleteBySpace(userId: string, spaceId: string): Promise<void> {
  await qdrant().delete(env().QDRANT_COLLECTION, {
    wait: true,
    filter: {
      must: [
        { key: "user_id", match: { value: userId } },
        { key: "space_id", match: { value: spaceId } },
      ],
    },
  });
}

export interface HybridSearchInput {
  userId: string;
  query: string;
  spaceIds?: string[];
  limit?: number;
  prefetchLimit?: number;
  minScore?: number;
}

/**
 * Hybrid retrieval in one round trip: dense + BM25 candidates, reranked by ColBERT.
 * Always filtered by `user_id` (tenant isolation happens here, never on the client).
 */
export async function hybridSearch({
  userId,
  query,
  spaceIds,
  limit = 6,
  prefetchLimit = 30,
  minScore,
}: HybridSearchInput): Promise<RetrievedChunk[]> {
  const e = env();
  const must: Array<Record<string, unknown>> = [{ key: "user_id", match: { value: userId } }];
  if (spaceIds && spaceIds.length > 0) must.push({ key: "space_id", match: { any: spaceIds } });
  const filter = { must } as Parameters<QdrantClient["query"]>[1]["filter"];

  try {
    const result = await qdrant().query(e.QDRANT_COLLECTION, {
      prefetch: [
        { query: doc(query, e.QDRANT_DENSE_MODEL), using: "dense", limit: prefetchLimit, filter },
        { query: doc(query, e.QDRANT_SPARSE_MODEL), using: "bm25", limit: prefetchLimit, filter },
      ],
      query: doc(query, e.QDRANT_RERANK_MODEL),
      using: "colbert",
      limit,
      with_payload: true,
      ...(minScore !== undefined ? { score_threshold: minScore } : {}),
    });
    return result.points.map((p) => ({
      ...(p.payload as unknown as ChunkPayload),
      id: String(p.id),
      score: p.score,
    }));
  } catch (err) {
    logger.error("qdrant hybrid search failed", { err });
    throw upstreamUnavailable("Document search", err);
  }
}
