import "server-only";

import { Ratelimit } from "@upstash/ratelimit";

import { env } from "@/server/env";
import { rateLimited } from "@/server/http/errors";

import { redis } from "./redis";
import { keys } from "./keys";

export interface Usage {
  limit: number;
  remaining: number;
  resetAt: number;
}

type LimiterName = "messages" | "ingest" | "voice";

const limiters = new Map<LimiterName, Ratelimit>();

function limiter(name: LimiterName): Ratelimit {
  let instance = limiters.get(name);
  if (instance) return instance;

  const tokensPerDay: Record<LimiterName, number> = {
    messages: env().DAILY_MESSAGE_LIMIT,
    ingest: 40,
    voice: 60,
  };

  instance = new Ratelimit({
    redis: redis(),
    limiter: Ratelimit.slidingWindow(tokensPerDay[name], "1 d"),
    prefix: `${keys.rateLimitPrefix}:${name}`,
    analytics: false,
    // Fail open: if Redis is unreachable for 1.5 s, allow the request rather than block users.
    timeout: 1500,
  });
  limiters.set(name, instance);
  return instance;
}

/** Consumes one unit for `identifier`; throws a 429 AppError when the window is exhausted. */
export async function enforceLimit(name: LimiterName, identifier: string): Promise<Usage> {
  const result = await limiter(name).limit(identifier);
  if (!result.success) throw rateLimited(result.reset);
  return { limit: result.limit, remaining: result.remaining, resetAt: result.reset };
}

/** Reads remaining quota without consuming it (for the sidebar usage meter). */
export async function peekLimit(name: LimiterName, identifier: string): Promise<Usage> {
  const { remaining, reset, limit } = await limiter(name).getRemaining(identifier);
  return { limit, remaining, resetAt: reset };
}
