import "server-only";

import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStreamResponse,
  generateText,
  isStepCount,
  streamText,
  toUIMessageStream,
} from "ai";
import { after } from "next/server";
import { z } from "zod";

import type { ChatRequest } from "@/lib/api-schemas";
import type { SaathiUIMessage } from "@/lib/chat-types";
import type { CurrentUser } from "@/server/auth/session";
import { enforceLimit } from "@/server/cache/rate-limit";
import { badRequest } from "@/server/http/errors";
import type { Logger } from "@/server/logger";
import { createChat, findOwnedChat, loadMessages, saveTurn, updateChat } from "@/server/repositories/chats";
import { getSpace, listSpaces } from "@/server/repositories/spaces";

import { compactHistory, messageText, provisionalTitle } from "./history";
import { fastModel, recordUsage, reportProviderError, selectChatModel } from "./models";
import { buildInstructions, TITLE_INSTRUCTIONS } from "./prompts";
import { createTools } from "./tools";

const MAX_STEPS = 4;
const MAX_USER_TEXT = 8000;

const userPartsSchema = z
  .array(z.object({ type: z.literal("text"), text: z.string().trim().min(1).max(MAX_USER_TEXT) }))
  .min(1)
  .max(4);

const generateMessageId = createIdGenerator({ prefix: "msg", size: 16 });

/**
 * One chat turn: authorize, rate-limit, load history, route to a model with tools,
 * stream the answer, and persist the user message and reply when the stream ends.
 */
export async function handleChatTurn(user: CurrentUser, request: ChatRequest, log: Logger): Promise<Response> {
  const parts = userPartsSchema.safeParse(request.message.parts);
  if (!parts.success) throw badRequest("Messages must contain text only.");
  const userMessage: SaathiUIMessage = { id: request.message.id, role: "user", parts: parts.data };

  await enforceLimit("messages", user.id);

  const [existing, spaces] = await Promise.all([findOwnedChat(user.id, request.id), listSpaces(user.id)]);
  const spaceId = existing ? existing.spaceId : request.spaceId;
  const space = spaceId ? await getSpace(user.id, spaceId) : null;
  const chat =
    existing ?? (await createChat({ id: request.id, userId: user.id, spaceId, title: provisionalTitle(userMessage) }));

  const history = existing ? await loadMessages(chat.id) : [];
  const allMessages = [...history, userMessage];

  const hasReadySources = spaces.some((s) => s.readyCount > 0);
  const webSearchEnabled = request.webSearch === "auto";
  const tools = createTools({
    userId: user.id,
    spaceIds: space ? [space.id] : [],
    docsEnabled: hasReadySources,
    webSearchEnabled,
  });

  const selected = await selectChatModel();
  const startedAt = Date.now();

  const result = streamText({
    model: selected.model,
    instructions: buildInstructions({
      userName: user.name.split(" ")[0] || "there",
      spaceName: space?.name ?? null,
      hasAnySpaces: hasReadySources,
      webSearchEnabled,
    }),
    messages: await convertToModelMessages(compactHistory(allMessages)),
    tools,
    stopWhen: isStepCount(MAX_STEPS),
    temperature: 0.3,
    maxRetries: 1,
    onStepEnd: () => recordUsage(selected.provider),
    onError: ({ error }) => {
      log.error("chat stream error", { err: error, provider: selected.provider });
      void reportProviderError(selected.provider, error);
    },
  });

  const isFirstTurn = history.length === 0;

  return createUIMessageStreamResponse({
    stream: toUIMessageStream<typeof tools, SaathiUIMessage>({
      stream: result.stream,
      originalMessages: allMessages,
      generateMessageId,
      messageMetadata: ({ part }) => {
        if (part.type === "start") {
          return { createdAt: Date.now(), model: selected.modelId, provider: selected.provider };
        }
        if (part.type === "finish") return { latencyMs: Date.now() - startedAt };
        return undefined;
      },
      onError: () => "Saathi could not finish this answer. Please try again in a moment.",
      onEnd: async ({ responseMessage, isAborted }) => {
        try {
          await saveTurn(chat.id, [userMessage, responseMessage]);
          log.info("chat turn saved", {
            chatId: chat.id,
            provider: selected.provider,
            aborted: isAborted,
            ms: Date.now() - startedAt,
          });
        } catch (err) {
          log.error("failed to persist chat turn", { err, chatId: chat.id });
        }
        if (isFirstTurn && !isAborted) {
          after(() => generateTitle(user.id, chat.id, userMessage, responseMessage, log));
        }
      },
    }),
  });
}

async function generateTitle(
  userId: string,
  chatId: string,
  userMessage: SaathiUIMessage,
  reply: SaathiUIMessage,
  log: Logger,
): Promise<void> {
  try {
    const { model, provider } = fastModel();
    const { text } = await generateText({
      model,
      instructions: TITLE_INSTRUCTIONS,
      prompt: `User: ${messageText(userMessage).slice(0, 500)}\nAssistant: ${messageText(reply).slice(0, 500)}`,
      maxOutputTokens: 24,
      maxRetries: 0,
    });
    await recordUsage(provider);
    const title = text
      .replace(/["'\n]/g, "")
      .trim()
      .slice(0, 80);
    if (title) await updateChat(userId, chatId, { title });
  } catch (err) {
    log.warn("title generation failed; keeping provisional title", { err, chatId });
  }
}
