import "server-only";

import { Redis } from "@upstash/redis";

import { env } from "@/server/env";
import { logger } from "@/server/logger";

let instance: Redis | undefined;

/** Upstash Redis over HTTPS: safe to call from any serverless function. */
export function redis(): Redis {
  instance ??= new Redis({
    url: env().UPSTASH_REDIS_REST_URL,
    token: env().UPSTASH_REDIS_REST_TOKEN,
    automaticDeserialization: true,
  });
  return instance;
}

/**
 * Redis only holds data that is safe to lose. If it is down, the app keeps working:
 * reads behave as cache misses and writes are skipped, with a warning logged.
 */
export async function safely<T>(op: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    logger.warn("redis operation failed; continuing without cache", { op, err });
    return fallback;
  }
}

export async function getJson<T>(key: string): Promise<T | null> {
  return safely("get", () => redis().get<T>(key), null);
}

export async function setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  await safely("set", () => redis().set(key, value, { ex: ttlSeconds }), null);
}

/** Read-through cache: returns the cached value, or computes, stores and returns it. */
export async function cached<T>(
  key: string,
  ttlSeconds: number,
  compute: () => Promise<T>,
): Promise<{ value: T; hit: boolean }> {
  const hit = await getJson<T>(key);
  if (hit !== null) return { value: hit, hit: true };
  const value = await compute();
  await setJson(key, value, ttlSeconds);
  return { value, hit: false };
}
