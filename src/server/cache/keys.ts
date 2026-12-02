import { createHash } from "node:crypto";

/**
 * Every Redis key the app uses is built here, so key formats and TTLs live in one place.
 * All keys are prefixed with `saathi:` to share an Upstash database safely.
 */
const P = "saathi";

/** Lowercase, collapse whitespace, strip trailing punctuation: "What is X?" == "what is x". */
export function normalizeQuery(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .replace(/[\s?!.。！？]+$/u, "")
    .trim();
}

export function hashOf(...parts: Array<string | number | null | undefined>): string {
  return createHash("sha256")
    .update(parts.map((p) => String(p ?? "")).join("␟"))
    .digest("base64url")
    .slice(0, 32);
}

/** UTC calendar day, used for daily budgets: "2026-11-22". */
export function dayStamp(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export const keys = {
  rateLimitPrefix: `${P}:rl`,
  providerBudget: (provider: string, day = dayStamp()) => `${P}:budget:${provider}:${day}`,
  providerCooldown: (provider: string) => `${P}:cool:${provider}`,
  answer: (hash: string) => `${P}:ans:${hash}`,
  webSearch: (hash: string) => `${P}:web:${hash}`,
  retrieval: (spaceKey: string, version: number | string, hash: string) => `${P}:ret:${spaceKey}:${version}:${hash}`,
  job: (jobId: string) => `${P}:job:${jobId}`,
  sourceLock: (sourceId: string) => `${P}:lock:src:${sourceId}`,
  tts: (hash: string) => `${P}:tts:${hash}`,
} as const;

/** Time-to-live values in seconds. */
export const ttl = {
  providerBudget: 26 * 60 * 60,
  providerCooldown: 60,
  answer: 24 * 60 * 60,
  webSearch: 6 * 60 * 60,
  retrieval: 10 * 60,
  job: 60 * 60,
  sourceLock: 5 * 60,
  tts: 7 * 24 * 60 * 60,
} as const;
