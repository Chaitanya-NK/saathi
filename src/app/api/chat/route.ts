import { chatRequestSchema } from "@/lib/api-schemas";
import { handleChatTurn } from "@/server/ai/chat-service";
import { authedRoute, parseJson } from "@/server/http/route";

/** Tool loops (search → answer) can take a while on free tiers. */
export const maxDuration = 60;

export const POST = authedRoute(async ({ req, user, log }) => {
  const body = await parseJson(req, chatRequestSchema);
  return handleChatTurn(user, body, log);
});
