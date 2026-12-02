import { z } from "zod";

import { addLinkSourceSchema, addTextSourceSchema, idSchema } from "@/lib/api-schemas";
import { badRequest } from "@/server/http/errors";
import { authedRoute, json, parseJson, parseWith } from "@/server/http/route";
import { ingestLink, ingestPdfUpload, ingestText } from "@/server/rag/ingest-service";

type Params = { spaceId: string };

/** Ingestion continues after the response via `after()`, so allow the full function lifetime. */
export const maxDuration = 300;

const jsonBodySchema = z.discriminatedUnion("kind", [addLinkSourceSchema, addTextSourceSchema]);

/**
 * Adds a source to a Space. Accepts either multipart (`file`) for uploads,
 * or JSON for links and pasted text. Responds 202 with a job id to poll.
 */
export const POST = authedRoute<Params>(async ({ req, user, params }) => {
  const spaceId = parseWith(idSchema, params.spaceId);
  const contentType = req.headers.get("content-type") ?? "";

  if (contentType.startsWith("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw badRequest("Attach a file in the `file` field.");
    return json(await ingestPdfUpload(user.id, spaceId, file), { status: 202 });
  }

  const body = await parseJson(req, jsonBodySchema);
  const accepted =
    body.kind === "text"
      ? await ingestText(user.id, spaceId, body.title, body.text)
      : await ingestLink(user.id, spaceId, body.kind, body.url);
  return json(accepted, { status: 202 });
});
