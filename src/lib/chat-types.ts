import type { UIMessage } from "ai";

/** One numbered source the model may cite as [n]. Shared by server tools and the client UI. */
export interface CitationSource {
  /** Citation number, unique within one assistant answer. */
  n: number;
  kind: "doc" | "web";
  title: string;
  url: string | null;
  page: number | null;
  sourceId: string | null;
  snippet: string;
}

export interface SourcesToolOutput {
  sources: CitationSource[];
  /** Set when the tool found nothing usable, so the model can say so. */
  note?: string;
}

export interface SaathiMessageMetadata {
  createdAt?: number;
  model?: string;
  provider?: "groq" | "google";
  cached?: boolean;
  latencyMs?: number;
}

/** Tool shapes as the client sees them in `message.parts` (`tool-searchDocs`, ...). */
export type SaathiUITools = {
  searchDocs: { input: { query: string }; output: SourcesToolOutput };
  webSearch: { input: { query: string }; output: SourcesToolOutput };
  readUrl: { input: { url: string }; output: SourcesToolOutput };
};

export type SaathiUIMessage = UIMessage<SaathiMessageMetadata, never, SaathiUITools>;

export type ToolName = keyof SaathiUITools;

export const TOOL_LABELS: Record<ToolName, { running: string; done: (count: number) => string }> = {
  searchDocs: {
    running: "Searching your docs…",
    done: (n) => `Searched your docs · ${n} source${n === 1 ? "" : "s"}`,
  },
  webSearch: {
    running: "Searching the web…",
    done: (n) => `Searched the web · ${n} result${n === 1 ? "" : "s"}`,
  },
  readUrl: {
    running: "Reading the page…",
    done: () => "Read the page",
  },
};
