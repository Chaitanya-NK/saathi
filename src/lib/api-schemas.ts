import { z } from "zod";

/** Request/response contracts shared by route handlers and the client. */

export const idSchema = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/, "Invalid id");

export const chatRequestSchema = z.object({
  /** Chat id (client-generated for new chats). */
  id: idSchema,
  /** The newest user message only; history is loaded from the database. */
  message: z.object({
    id: z.string().min(1).max(64),
    role: z.literal("user"),
    parts: z.array(z.unknown()).min(1).max(20),
  }),
  spaceId: idSchema.nullable().default(null),
  webSearch: z.enum(["auto", "off"]).default("auto"),
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const createSpaceSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default("#B4530A"),
  language: z.enum(["en", "hi", "bn", "ta", "te", "mr", "gu", "kn", "ml", "pa", "od"]).default("en"),
});

export const updateChatSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    isPublic: z.boolean().optional(),
  })
  .refine((v) => v.title !== undefined || v.isPublic !== undefined, "Nothing to update");

export const addLinkSourceSchema = z.object({
  kind: z.enum(["url", "youtube"]),
  url: z.url().max(2048),
});

export const addTextSourceSchema = z.object({
  kind: z.literal("text"),
  title: z.string().trim().min(1).max(120),
  text: z.string().trim().min(20).max(200_000),
});

export const feedbackSchema = z.object({
  messageId: z.string().min(1).max(64),
  rating: z.enum(["up", "down"]),
  note: z.string().trim().max(1000).optional(),
});

export const ttsRequestSchema = z.object({
  text: z.string().trim().min(1).max(2500),
  language: z
    .string()
    .regex(/^[a-z]{2,3}-IN$/)
    .default("hi-IN"),
});

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
  requestId?: string;
}

export interface ChatSummary {
  id: string;
  title: string;
  spaceId: string | null;
  isPublic: boolean;
  shareSlug: string | null;
  updatedAt: string;
}

export interface SpaceSummary {
  id: string;
  name: string;
  color: string;
  language: string;
  sourceCount: number;
  readyCount: number;
}

export interface SourceSummary {
  id: string;
  type: "pdf" | "url" | "youtube" | "text";
  title: string;
  url: string | null;
  pages: number | null;
  chunkCount: number;
  status: "processing" | "ready" | "failed";
  error: string | null;
  createdAt: string;
}

export interface IngestAccepted {
  sourceId: string;
  jobId: string;
}

export interface UsageSummary {
  limit: number;
  remaining: number;
  resetAt: number;
}
