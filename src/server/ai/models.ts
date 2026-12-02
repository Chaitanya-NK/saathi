import "server-only";

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import type { LanguageModel } from "ai";

import {
  coolDownProvider,
  isCoolingDown,
  providerUsageToday,
  recordProviderCall,
} from "@/server/cache/provider-health";
import { env } from "@/server/env";
import { logger } from "@/server/logger";

export type ProviderName = "groq" | "google";

export interface SelectedModel {
  model: LanguageModel;
  provider: ProviderName;
  modelId: string;
}

let groqProvider: ReturnType<typeof createGroq> | undefined;
let googleProvider: ReturnType<typeof createGoogleGenerativeAI> | undefined;

export function groq() {
  groqProvider ??= createGroq({ apiKey: env().GROQ_API_KEY });
  return groqProvider;
}

function google() {
  googleProvider ??= createGoogleGenerativeAI({ apiKey: env().GOOGLE_GENERATIVE_AI_API_KEY });
  return googleProvider;
}

/** Stop routing to Groq at 90% of its daily free quota, leaving headroom for in-flight chats. */
const BUDGET_HEADROOM = 0.9;

/**
 * Picks the chat model for this request: Groq unless it is cooling down after an error
 * or close to its daily budget, otherwise Gemini. The decision costs two Redis reads.
 */
export async function selectChatModel(): Promise<SelectedModel> {
  const e = env();
  const [cooling, used] = await Promise.all([isCoolingDown("groq"), providerUsageToday("groq")]);
  const overBudget = used >= e.GROQ_DAILY_REQUEST_BUDGET * BUDGET_HEADROOM;

  if (!cooling && !overBudget) {
    return { model: groq()(e.LLM_PRIMARY_MODEL), provider: "groq", modelId: e.LLM_PRIMARY_MODEL };
  }
  logger.info("routing chat to fallback provider", { cooling, used });
  return { model: google()(e.LLM_FALLBACK_MODEL), provider: "google", modelId: e.LLM_FALLBACK_MODEL };
}

/** Small, fast model for cheap side tasks such as chat titles. */
export function fastModel(): SelectedModel {
  const id = env().LLM_FAST_MODEL;
  return { model: groq()(id), provider: "groq", modelId: id };
}

/** Called once per LLM step so the daily budget stays accurate. */
export async function recordUsage(provider: ProviderName): Promise<void> {
  await recordProviderCall(provider);
}

/** 429 and 5xx responses put the provider in a short cooldown so the next request fails over. */
export async function reportProviderError(provider: ProviderName, err: unknown): Promise<void> {
  const status = (err as { statusCode?: number })?.statusCode;
  if (status === 429 || (status !== undefined && status >= 500)) {
    await coolDownProvider(provider);
    logger.warn("provider cooled down", { provider, status });
  }
}
