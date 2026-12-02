import { getToolName, isToolUIPart } from "ai";

import type { CitationSource, SaathiUIMessage, ToolName } from "@/lib/chat-types";

export interface ToolActivity {
  key: string;
  tool: ToolName;
  state: "running" | "done" | "error";
  count: number;
}

/** All citation sources returned by tools in one assistant message, keyed by number. */
export function collectSources(message: SaathiUIMessage): Map<number, CitationSource> {
  const sources = new Map<number, CitationSource>();
  for (const part of message.parts) {
    if (isToolUIPart(part) && part.state === "output-available") {
      const output = part.output as { sources?: CitationSource[] } | undefined;
      for (const s of output?.sources ?? []) sources.set(s.n, s);
    }
  }
  return sources;
}

export function toolActivities(message: SaathiUIMessage): ToolActivity[] {
  const out: ToolActivity[] = [];
  message.parts.forEach((part, i) => {
    if (!isToolUIPart(part)) return;
    const tool = getToolName(part) as ToolName;
    const state = part.state === "output-available" ? "done" : part.state === "output-error" ? "error" : "running";
    const count =
      part.state === "output-available" ? ((part.output as { sources?: unknown[] })?.sources?.length ?? 0) : 0;
    out.push({ key: `${message.id}-${i}`, tool, state, count });
  });
  return out;
}

export function messageText(message: SaathiUIMessage): string {
  return message.parts
    .map((p) => (p.type === "text" ? p.text : ""))
    .join("")
    .trim();
}

/** Text suitable for read-aloud: no Markdown symbols or citation markers. */
export function speakableText(markdown: string): string {
  return markdown
    .replace(/\[(\d{1,2})\]/g, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*_`>|]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2500);
}

/** Picks a Sarvam language code from the script used in the text. */
export function detectSpeechLanguage(text: string): string {
  if (/[ऀ-ॿ]/.test(text)) return "hi-IN";
  if (/[ঀ-৿]/.test(text)) return "bn-IN";
  if (/[஀-௿]/.test(text)) return "ta-IN";
  if (/[ఀ-౿]/.test(text)) return "te-IN";
  if (/[ಀ-೿]/.test(text)) return "kn-IN";
  if (/[ഀ-ൿ]/.test(text)) return "ml-IN";
  if (/[઀-૿]/.test(text)) return "gu-IN";
  if (/[਀-੿]/.test(text)) return "pa-IN";
  if (/[଀-୿]/.test(text)) return "od-IN";
  return "en-IN";
}
