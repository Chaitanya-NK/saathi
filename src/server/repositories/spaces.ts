import "server-only";

import { and, eq, sql } from "drizzle-orm";
import { nanoid } from "nanoid";

import type { SpaceSummary } from "@/lib/api-schemas";
import { db, schema } from "@/server/db";
import { notFound } from "@/server/http/errors";

const { spaces, sources } = schema;

export async function listSpaces(userId: string): Promise<SpaceSummary[]> {
  const rows = await db()
    .select({
      id: spaces.id,
      name: spaces.name,
      color: spaces.color,
      language: spaces.language,
      sourceCount: sql<number>`count(${sources.id})::int`,
      readyCount: sql<number>`count(${sources.id}) filter (where ${sources.status} = 'ready')::int`,
    })
    .from(spaces)
    .leftJoin(sources, eq(sources.spaceId, spaces.id))
    .where(eq(spaces.userId, userId))
    .groupBy(spaces.id)
    .orderBy(spaces.createdAt);
  return rows;
}

export async function getSpace(userId: string, spaceId: string) {
  const [space] = await db()
    .select()
    .from(spaces)
    .where(and(eq(spaces.id, spaceId), eq(spaces.userId, userId)))
    .limit(1);
  if (!space) throw notFound("Space");
  return space;
}

export async function createSpace(userId: string, input: { name: string; color: string; language: string }) {
  const [space] = await db()
    .insert(spaces)
    .values({ id: nanoid(), userId, ...input })
    .returning();
  return space!;
}

export async function deleteSpace(userId: string, spaceId: string): Promise<void> {
  const deleted = await db()
    .delete(spaces)
    .where(and(eq(spaces.id, spaceId), eq(spaces.userId, userId)))
    .returning({ id: spaces.id });
  if (deleted.length === 0) throw notFound("Space");
}

/** Bumps the version so retrieval caches keyed on it expire naturally. */
export async function bumpSpaceVersion(spaceId: string): Promise<void> {
  await db()
    .update(spaces)
    .set({ version: sql`${spaces.version} + 1` })
    .where(eq(spaces.id, spaceId));
}

/** Versions for a set of spaces, used in cache keys. */
export async function spaceVersions(userId: string, spaceIds: string[]): Promise<string> {
  if (spaceIds.length === 0) return "none";
  const rows = await db()
    .select({ id: spaces.id, version: spaces.version })
    .from(spaces)
    .where(eq(spaces.userId, userId));
  const wanted = new Set(spaceIds);
  return rows
    .filter((r) => wanted.has(r.id))
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((r) => `${r.id}.${r.version}`)
    .join(",");
}
