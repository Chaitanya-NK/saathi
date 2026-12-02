import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import type { ChatSummary } from "@/lib/api-schemas";
import type { SaathiUIMessage } from "@/lib/chat-types";
import { db, schema } from "@/server/db";
import { AppError, notFound } from "@/server/http/errors";

const { chats, messages } = schema;

function toSummary(row: typeof chats.$inferSelect): ChatSummary {
  return {
    id: row.id,
    title: row.title,
    spaceId: row.spaceId,
    isPublic: row.isPublic,
    shareSlug: row.shareSlug,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listChats(userId: string, limit = 50): Promise<ChatSummary[]> {
  const rows = await db()
    .select()
    .from(chats)
    .where(eq(chats.userId, userId))
    .orderBy(desc(chats.updatedAt))
    .limit(limit);
  return rows.map(toSummary);
}

/** Returns the chat if it belongs to the user, null if it does not exist, 403 if someone else's. */
export async function findOwnedChat(userId: string, chatId: string) {
  const [row] = await db().select().from(chats).where(eq(chats.id, chatId)).limit(1);
  if (!row) return null;
  if (row.userId !== userId) throw new AppError("FORBIDDEN", "This chat belongs to someone else.");
  return row;
}

export async function getOwnedChat(userId: string, chatId: string) {
  const chat = await findOwnedChat(userId, chatId);
  if (!chat) throw notFound("Chat");
  return chat;
}

export async function createChat(input: { id: string; userId: string; spaceId: string | null; title: string }) {
  const [row] = await db().insert(chats).values(input).onConflictDoNothing().returning();
  return row ?? (await getOwnedChat(input.userId, input.id));
}

export async function updateChat(
  userId: string,
  chatId: string,
  patch: { title?: string; isPublic?: boolean; spaceId?: string | null },
) {
  const chat = await getOwnedChat(userId, chatId);
  const shareSlug =
    patch.isPublic === undefined ? chat.shareSlug : patch.isPublic ? (chat.shareSlug ?? nanoid(12)) : null;
  const [row] = await db()
    .update(chats)
    .set({ ...patch, shareSlug })
    .where(and(eq(chats.id, chatId), eq(chats.userId, userId)))
    .returning();
  return toSummary(row!);
}

export async function deleteChat(userId: string, chatId: string) {
  const deleted = await db()
    .delete(chats)
    .where(and(eq(chats.id, chatId), eq(chats.userId, userId)))
    .returning({ id: chats.id });
  if (deleted.length === 0) throw notFound("Chat");
}

export async function loadMessages(chatId: string): Promise<SaathiUIMessage[]> {
  const rows = await db().select().from(messages).where(eq(messages.chatId, chatId)).orderBy(asc(messages.createdAt));
  return rows.map(
    (r) =>
      ({
        id: r.id,
        role: r.role,
        parts: r.parts,
        metadata: r.metadata ?? undefined,
      }) as SaathiUIMessage,
  );
}

/**
 * Persists messages produced by one turn (the user message and the assistant reply).
 * Upserts by id, so a retried request never duplicates rows. Touches the chat's updatedAt.
 */
export async function saveTurn(chatId: string, turn: SaathiUIMessage[]): Promise<void> {
  if (turn.length === 0) return;
  const base = Date.now();
  const rows = turn.map((m, i) => ({
    id: m.id,
    chatId,
    role: m.role,
    parts: m.parts as unknown[],
    metadata: (m.metadata ?? null) as Record<string, unknown> | null,
    // Keep insertion order stable even within the same millisecond.
    createdAt: new Date(base + i),
  }));
  await db().batch([
    db().insert(messages).values(rows).onConflictDoNothing({ target: messages.id }),
    db().update(chats).set({ updatedAt: new Date() }).where(eq(chats.id, chatId)),
  ]);
}

export async function getPublicChat(shareSlug: string) {
  const [chat] = await db()
    .select()
    .from(chats)
    .where(and(eq(chats.shareSlug, shareSlug), eq(chats.isPublic, true)))
    .limit(1);
  if (!chat) throw notFound("Shared chat");
  return { chat: toSummary(chat), messages: await loadMessages(chat.id) };
}
