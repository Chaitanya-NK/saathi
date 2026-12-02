import { idSchema, updateChatSchema } from "@/lib/api-schemas";
import { authedRoute, json, parseJson, parseWith } from "@/server/http/route";
import { deleteChat, getOwnedChat, loadMessages, updateChat } from "@/server/repositories/chats";

type Params = { chatId: string };

export const GET = authedRoute<Params>(async ({ user, params }) => {
  const chatId = parseWith(idSchema, params.chatId);
  const chat = await getOwnedChat(user.id, chatId);
  return json({ chat, messages: await loadMessages(chat.id) });
});

export const PATCH = authedRoute<Params>(async ({ req, user, params }) => {
  const chatId = parseWith(idSchema, params.chatId);
  const patch = await parseJson(req, updateChatSchema);
  return json({ chat: await updateChat(user.id, chatId, patch) });
});

export const DELETE = authedRoute<Params>(async ({ user, params }) => {
  const chatId = parseWith(idSchema, params.chatId);
  await deleteChat(user.id, chatId);
  return new Response(null, { status: 204 });
});
