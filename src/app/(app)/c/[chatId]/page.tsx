import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ChatView } from "@/components/chat/chat-view";
import { idSchema } from "@/lib/api-schemas";
import { requireUserOrRedirect } from "@/server/auth/session";
import { AppError } from "@/server/http/errors";
import { findOwnedChat, loadMessages } from "@/server/repositories/chats";

export const metadata: Metadata = { title: "Chat" };

export default async function ChatPage({ params }: { params: Promise<{ chatId: string }> }) {
  const [user, { chatId }] = await Promise.all([requireUserOrRedirect(), params]);
  if (!idSchema.safeParse(chatId).success) notFound();

  let chat;
  try {
    chat = await findOwnedChat(user.id, chatId);
  } catch (err) {
    if (err instanceof AppError && err.code === "FORBIDDEN") notFound();
    throw err;
  }

  // A chat id that does not exist yet is a brand-new chat whose first message is in flight.
  const messages = chat ? await loadMessages(chat.id) : [];

  return (
    <ChatView
      key={chatId}
      chatId={chatId}
      initialMessages={messages}
      initialTitle={chat?.title}
      initialSpaceId={chat?.spaceId ?? null}
      userFirstName={user.name.split(/\s+/)[0] || "there"}
    />
  );
}
