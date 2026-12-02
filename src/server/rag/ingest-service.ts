import "server-only";

import { after } from "next/server";
import { nanoid } from "nanoid";

import type { IngestAccepted } from "@/lib/api-schemas";
import { writeJob } from "@/server/cache/jobs";
import { enforceLimit } from "@/server/cache/rate-limit";
import { env } from "@/server/env";
import { AppError, badRequest } from "@/server/http/errors";
import { parsePublicHttpUrl } from "@/server/http/safe-url";
import { getSpace } from "@/server/repositories/spaces";
import { createSource } from "@/server/repositories/sources";

import {
  extractPdf,
  extractPlainText,
  extractWebPage,
  extractYoutube,
  parseYoutubeId,
  type Extracted,
} from "./extract";
import { runIngestion } from "./ingest";

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46]; // %PDF

type Kind = "pdf" | "url" | "youtube" | "text";

/**
 * Creates the source row and job, responds immediately, and finishes the work with `after()`
 * so the request returns in milliseconds while Vercel keeps the function alive to complete it.
 */
async function accept(
  userId: string,
  spaceId: string,
  kind: Kind,
  title: string,
  url: string | null,
  load: () => Promise<Extracted>,
): Promise<IngestAccepted> {
  await getSpace(userId, spaceId); // ownership check
  await enforceLimit("ingest", userId);

  const source = await createSource({ userId, spaceId, type: kind, title, url });
  const jobId = nanoid();
  await writeJob({ id: jobId, userId, sourceId: source.id, status: "queued", progress: 0, message: "Queued" });

  after(() => runIngestion({ jobId, userId, spaceId, sourceId: source.id, sourceType: kind, load }));
  return { sourceId: source.id, jobId };
}

export async function ingestPdfUpload(userId: string, spaceId: string, file: File): Promise<IngestAccepted> {
  const maxBytes = env().MAX_UPLOAD_MB * 1024 * 1024;
  if (file.size === 0) throw badRequest("The file is empty.");
  if (file.size > maxBytes) {
    throw new AppError("PAYLOAD_TOO_LARGE", `Files must be under ${env().MAX_UPLOAD_MB} MB.`);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isPdf = PDF_MAGIC.every((b, i) => bytes[i] === b);

  if (isPdf) {
    return accept(userId, spaceId, "pdf", file.name, null, () => extractPdf(bytes, file.name));
  }
  if (file.type.startsWith("text/") || /\.(txt|md|csv)$/i.test(file.name)) {
    const text = new TextDecoder("utf-8").decode(bytes);
    return accept(userId, spaceId, "text", file.name, null, async () => extractPlainText(file.name, text));
  }
  throw new AppError("UNSUPPORTED_MEDIA_TYPE", "Only PDF and plain-text files are supported.");
}

export async function ingestLink(
  userId: string,
  spaceId: string,
  kind: "url" | "youtube",
  rawUrl: string,
): Promise<IngestAccepted> {
  const url = parsePublicHttpUrl(rawUrl); // fast shape check; DNS checks run inside the job
  const isYoutube = kind === "youtube" || parseYoutubeId(url.toString()) !== null;
  if (isYoutube) {
    return accept(userId, spaceId, "youtube", "YouTube video", url.toString(), () => extractYoutube(url.toString()));
  }
  return accept(userId, spaceId, "url", url.hostname, url.toString(), () => extractWebPage(url.toString()));
}

export async function ingestText(userId: string, spaceId: string, title: string, text: string) {
  return accept(userId, spaceId, "text", title, null, async () => extractPlainText(title, text));
}
