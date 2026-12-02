import type { UsageSummary } from "@/lib/api-schemas";
import { peekLimit } from "@/server/cache/rate-limit";
import { authedRoute, json } from "@/server/http/route";

export const GET = authedRoute(async ({ user }) => {
  const usage: UsageSummary = await peekLimit("messages", user.id);
  return json({ usage }, { headers: { "cache-control": "no-store" } });
});
