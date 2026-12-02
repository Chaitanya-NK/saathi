import { feedbackSchema } from "@/lib/api-schemas";
import { authedRoute, parseJson } from "@/server/http/route";
import { upsertFeedback } from "@/server/repositories/feedback";

export const POST = authedRoute(async ({ req, user }) => {
  const input = await parseJson(req, feedbackSchema);
  await upsertFeedback({ userId: user.id, ...input });
  return new Response(null, { status: 204 });
});
