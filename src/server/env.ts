import "server-only";

import { z } from "zod";

/**
 * Server environment, validated once at startup.
 * Every secret the app needs is declared here; nothing reads `process.env` directly elsewhere.
 */
const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.url().default("http://localhost:3000"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),

  // Database (Neon Postgres)
  DATABASE_URL: z.url(),

  // Auth (Better Auth)
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  GITHUB_CLIENT_ID: z.string().min(1),
  GITHUB_CLIENT_SECRET: z.string().min(1),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // LLMs
  GROQ_API_KEY: z.string().min(1),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().min(1),
  LLM_PRIMARY_MODEL: z.string().default("openai/gpt-oss-120b"),
  LLM_FAST_MODEL: z.string().default("llama-3.1-8b-instant"),
  LLM_FALLBACK_MODEL: z.string().default("gemini-flash-latest"),
  GROQ_DAILY_REQUEST_BUDGET: z.coerce.number().int().positive().default(1000),

  // Vector store (Qdrant Cloud with Cloud Inference)
  QDRANT_URL: z.url(),
  QDRANT_API_KEY: z.string().min(1),
  QDRANT_COLLECTION: z.string().default("chunks"),
  QDRANT_DENSE_MODEL: z.string().default("sentence-transformers/all-minilm-l6-v2"),
  QDRANT_DENSE_SIZE: z.coerce.number().int().positive().default(384),
  QDRANT_SPARSE_MODEL: z.string().default("qdrant/bm25"),
  QDRANT_RERANK_MODEL: z.string().default("answerdotai/answerai-colbert-small-v1"),
  QDRANT_RERANK_SIZE: z.coerce.number().int().positive().default(96),

  // Redis (Upstash)
  UPSTASH_REDIS_REST_URL: z.url(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1),

  // Web search (Tavily)
  TAVILY_API_KEY: z.string().min(1),

  // Voice (Sarvam). Optional: without it, voice falls back to Groq Whisper and TTS is disabled.
  SARVAM_API_KEY: z.string().optional(),
  SARVAM_STT_MODEL: z.string().default("saaras:v4"),
  SARVAM_TTS_MODEL: z.string().default("bulbul:v3"),
  SARVAM_TTS_SPEAKER: z.string().default("priya"),

  // Product limits
  DAILY_MESSAGE_LIMIT: z.coerce.number().int().positive().default(30),
  MAX_UPLOAD_MB: z.coerce.number().int().positive().default(20),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function loadEnv(): ServerEnv {
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`).join("\n");
    throw new Error(`Invalid server environment:\n${issues}\nSee .env.example.`);
  }
  return parsed.data;
}

let cached: ServerEnv | undefined;

/** Lazily validated so `next build` can run without secrets; the first real request validates. */
export function env(): ServerEnv {
  cached ??= loadEnv();
  return cached;
}
