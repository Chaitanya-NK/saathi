import "server-only";

import { tavily } from "@tavily/core";
import { tool } from "ai";
import { z } from "zod";

import type { CitationSource, SourcesToolOutput } from "@/lib/chat-types";
import { hashOf, keys, normalizeQuery, ttl } from "@/server/cache/keys";
import { cached } from "@/server/cache/redis";
import { env } from "@/server/env";
import { AppError } from "@/server/http/errors";
import { logger } from "@/server/logger";
import { extractWebPage } from "@/server/rag/extract";
import { retrieve } from "@/server/rag/retrieve";

export interface ToolContext {
  userId: string;
  /** Empty = search all of the user's Spaces. */
  spaceIds: string[];
  webSearchEnabled: boolean;
  docsEnabled: boolean;
}

/**
 * Free LLM tiers limit tokens per minute (Groq: ~8K TPM on some models), so tool output is kept
 * compact: ~5 passages × 900 chars ≈ 1.1K tokens per search.
 */
const SNIPPET_CHARS = 900;
const MAX_PAGE_CHARS = 4000;

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max).trimEnd()}…`;
}

let tavilyClient: ReturnType<typeof tavily> | undefined;
function tavilyApi() {
  tavilyClient ??= tavily({ apiKey: env().TAVILY_API_KEY });
  return tavilyClient;
}

interface WebResult {
  title: string;
  url: string;
  content: string;
}

/**
 * Builds the tools for one chat turn. A shared counter gives every source a unique
 * citation number across all tool calls in the turn, so [n] markers never collide.
 */
export function createTools(ctx: ToolContext) {
  let counter = 0;
  const number = (s: Omit<CitationSource, "n">): CitationSource => ({ ...s, n: ++counter });

  const searchDocs = tool({
    description:
      "Search the user's uploaded documents (PDFs, web pages, video transcripts, notes). Returns numbered passages to cite.",
    inputSchema: z.object({
      query: z.string().min(2).max(300).describe("A standalone search query including any needed context."),
    }),
    execute: async ({ query }): Promise<SourcesToolOutput> => {
      const chunks = await retrieve({ userId: ctx.userId, query, spaceIds: ctx.spaceIds, limit: 5 });
      if (chunks.length === 0) {
        return { sources: [], note: "No relevant passages were found in the user's documents." };
      }
      return {
        sources: chunks.map((c) =>
          number({
            kind: "doc",
            title: c.title,
            url: c.url,
            page: c.page,
            sourceId: c.source_id,
            snippet: truncate(c.text, SNIPPET_CHARS),
          }),
        ),
      };
    },
  });

  const webSearch = tool({
    description: "Search the web for current information. Returns numbered results to cite.",
    inputSchema: z.object({
      query: z.string().min(2).max(300).describe("A concise web search query."),
    }),
    execute: async ({ query }): Promise<SourcesToolOutput> => {
      try {
        const { value } = await cached<WebResult[]>(
          keys.webSearch(hashOf(normalizeQuery(query))),
          ttl.webSearch,
          async () => {
            const res = await tavilyApi().search(query, { maxResults: 5, searchDepth: "basic" });
            return res.results.map((r) => ({ title: r.title, url: r.url, content: r.content }));
          },
        );
        if (value.length === 0) return { sources: [], note: "The web search returned no results." };
        return {
          sources: value.map((r) =>
            number({
              kind: "web",
              title: r.title,
              url: r.url,
              page: null,
              sourceId: null,
              snippet: truncate(r.content, SNIPPET_CHARS),
            }),
          ),
        };
      } catch (err) {
        logger.warn("web search failed", { err });
        return { sources: [], note: "Web search is unavailable right now. Answer from your own knowledge and say so." };
      }
    },
  });

  const readUrl = tool({
    description: "Read the main text of a single web page or PDF link the user provided.",
    inputSchema: z.object({ url: z.url().describe("The full http(s) URL.") }),
    execute: async ({ url }): Promise<SourcesToolOutput> => {
      try {
        const page = await extractWebPage(url);
        const text = page.sections.map((s) => s.text).join("\n\n");
        return {
          sources: [
            number({
              kind: "web",
              title: page.title,
              url: page.url ?? url,
              page: null,
              sourceId: null,
              snippet: truncate(text, MAX_PAGE_CHARS),
            }),
          ],
        };
      } catch (err) {
        const reason = err instanceof AppError ? err.message : "The page could not be read.";
        return { sources: [], note: reason };
      }
    },
  });

  return {
    ...(ctx.docsEnabled ? { searchDocs } : {}),
    ...(ctx.webSearchEnabled ? { webSearch, readUrl } : {}),
  };
}

export type SaathiTools = ReturnType<typeof createTools>;
