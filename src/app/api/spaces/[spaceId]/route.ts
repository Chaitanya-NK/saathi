import { idSchema } from "@/lib/api-schemas";
import { authedRoute, json, parseWith } from "@/server/http/route";
import { logger } from "@/server/logger";
import { deleteBySpace } from "@/server/rag/vector-store";
import { deleteSpace, getSpace } from "@/server/repositories/spaces";
import { listSources } from "@/server/repositories/sources";

type Params = { spaceId: string };

export const GET = authedRoute<Params>(async ({ user, params }) => {
  const spaceId = parseWith(idSchema, params.spaceId);
  const space = await getSpace(user.id, spaceId);
  return json({ space, sources: await listSources(user.id, spaceId) });
});

export const DELETE = authedRoute<Params>(async ({ user, params }) => {
  const spaceId = parseWith(idSchema, params.spaceId);
  await getSpace(user.id, spaceId);
  // Vectors first: if this fails the Space still exists and the user can retry.
  await deleteBySpace(user.id, spaceId).catch((err: unknown) => {
    logger.error("failed to delete space vectors", { err, spaceId });
    throw err;
  });
  await deleteSpace(user.id, spaceId);
  return new Response(null, { status: 204 });
});
