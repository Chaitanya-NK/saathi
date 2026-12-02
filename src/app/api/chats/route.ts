import { authedRoute, json } from "@/server/http/route";
import { listChats } from "@/server/repositories/chats";

export const GET = authedRoute(async ({ user }) => {
  return json({ chats: await listChats(user.id) });
});
