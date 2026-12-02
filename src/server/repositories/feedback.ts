import "server-only";

import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { db, schema } from "@/server/db";
import { notFound } from "@/server/http/errors";

import { getOwnedChat } from "./chats";

const { feedback, messages } = schema;

export async function upsertFeedback(input: {
  userId: string;
  messageId: string;
  rating: "up" | "down";
  note?: string;
}) {
  const [message] = await db()
    .select({ chatId: messages.chatId })
    .from(messages)
    .where(eq(messages.id, input.messageId))
    .limit(1);
  if (!message) throw notFound("Message");
  await getOwnedChat(input.userId, message.chatId); // authorization

  await db()
    .insert(feedback)
    .values({ id: nanoid(), ...input, note: input.note ?? null })
    .onConflictDoUpdate({
      target: [feedback.messageId, feedback.userId],
      set: { rating: input.rating, note: input.note ?? null },
    });
}
