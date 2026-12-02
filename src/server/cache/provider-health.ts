import "server-only";

import { keys, ttl } from "./keys";
import { redis, safely } from "./redis";

/**
 * Tracks how much of a provider's free daily quota we have used, and whether it is
 * cooling down after an error. The model router reads this before every call.
 */
export async function recordProviderCall(provider: string): Promise<number> {
  const key = keys.providerBudget(provider);
  return safely(
    "budget.incr",
    async () => {
      const [count] = await redis().pipeline().incr(key).expire(key, ttl.providerBudget).exec<[number, number]>();
      return count;
    },
    0,
  );
}

export async function providerUsageToday(provider: string): Promise<number> {
  return safely("budget.get", async () => (await redis().get<number>(keys.providerBudget(provider))) ?? 0, 0);
}

export async function coolDownProvider(provider: string, seconds: number = ttl.providerCooldown): Promise<void> {
  await safely("cool.set", () => redis().set(keys.providerCooldown(provider), 1, { ex: seconds }), null);
}

export async function isCoolingDown(provider: string): Promise<boolean> {
  return safely("cool.get", async () => (await redis().exists(keys.providerCooldown(provider))) === 1, false);
}
