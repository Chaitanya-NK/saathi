import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import type { SourceSummary } from "@/lib/api-schemas";
import { db, schema } from "@/server/db";
import { notFound } from "@/server/http/errors";

const { sources } = schema;

type SourceType = SourceSummary["type"];

function toSummary(row: typeof sources.$inferSelect): SourceSummary {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    url: row.url,
    pages: row.pages,
    chunkCount: row.chunkCount,
    status: row.status,
    error: row.error,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listSources(userId: string, spaceId: string): Promise<SourceSummary[]> {
  const rows = await db()
    .select()
    .from(sources)
    .where(and(eq(sources.spaceId, spaceId), eq(sources.userId, userId)))
    .orderBy(desc(sources.createdAt));
  return rows.map(toSummary);
}

export async function createSource(input: {
  userId: string;
  spaceId: string;
  type: SourceType;
  title: string;
  url?: string | null;
}) {
  const [row] = await db()
    .insert(sources)
    .values({ id: nanoid(), status: "processing", url: null, ...input })
    .returning();
  return row!;
}

export async function getSource(userId: string, sourceId: string) {
  const [row] = await db()
    .select()
    .from(sources)
    .where(and(eq(sources.id, sourceId), eq(sources.userId, userId)))
    .limit(1);
  if (!row) throw notFound("Source");
  return row;
}

export async function markSourceReady(
  sourceId: string,
  data: { title: string; pages: number | null; chunkCount: number; url: string | null },
) {
  await db()
    .update(sources)
    .set({ ...data, status: "ready", error: null })
    .where(eq(sources.id, sourceId));
}

export async function markSourceFailed(sourceId: string, error: string) {
  await db()
    .update(sources)
    .set({ status: "failed", error: error.slice(0, 500) })
    .where(eq(sources.id, sourceId));
}

export async function deleteSourceRow(userId: string, sourceId: string) {
  await db()
    .delete(sources)
    .where(and(eq(sources.id, sourceId), eq(sources.userId, userId)));
}
