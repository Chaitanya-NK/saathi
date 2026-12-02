import { createSpaceSchema } from "@/lib/api-schemas";
import { conflict } from "@/server/http/errors";
import { authedRoute, json, parseJson } from "@/server/http/route";
import { createSpace, listSpaces } from "@/server/repositories/spaces";

const MAX_SPACES = 20;

export const GET = authedRoute(async ({ user }) => {
  return json({ spaces: await listSpaces(user.id) });
});

export const POST = authedRoute(async ({ req, user }) => {
  const input = await parseJson(req, createSpaceSchema);
  const existing = await listSpaces(user.id);
  if (existing.length >= MAX_SPACES) throw conflict(`You can have up to ${MAX_SPACES} Spaces.`);
  const space = await createSpace(user.id, input);
  return json({ space }, { status: 201 });
});
