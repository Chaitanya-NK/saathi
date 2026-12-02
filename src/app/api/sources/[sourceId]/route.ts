import { idSchema } from "@/lib/api-schemas";
import { authedRoute, parseWith } from "@/server/http/route";
import { deleteBySource } from "@/server/rag/vector-store";
import { bumpSpaceVersion } from "@/server/repositories/spaces";
import { deleteSourceRow, getSource } from "@/server/repositories/sources";

type Params = { sourceId: string };

export const DELETE = authedRoute<Params>(async ({ user, params }) => {
  const sourceId = parseWith(idSchema, params.sourceId);
  const source = await getSource(user.id, sourceId);
  await deleteBySource(user.id, sourceId);
  await deleteSourceRow(user.id, sourceId);
  await bumpSpaceVersion(source.spaceId);
  return new Response(null, { status: 204 });
});
