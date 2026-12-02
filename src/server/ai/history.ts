import type { SaathiUIMessage } from "@/lib/chat-types";

/**
 * Keeps model context small and cheap. Earlier turns keep only their text (tool calls and
 * their large outputs are dropped), and only the last `maxMessages` are sent.
 * The full messages, with tool parts, stay in the database for the UI.
 */
export function compactHistory(messages: SaathiUIMessage[], maxMessages = 8): SaathiUIMessage[] {
  const recent = messages.slice(-maxMessages);
  const last = recent.length - 1;
  return recent
    .map((m, i) => {
      if (i === last) return m;
      const textParts = m.parts.filter((p) => p.type === "text");
      return { ...m, parts: textParts };
    })
    .filter((m) => m.parts.length > 0);
}

/** First line of the user's text, trimmed, used as a provisional chat title. */
export function provisionalTitle(message: Pick<SaathiUIMessage, "parts">): string {
  const text = message.parts
    .filter((p): p is Extract<typeof p, { type: "text" }> => p.type === "text")
    .map((p) => p.text)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return "New chat";
  return text.length > 60 ? `${text.slice(0, 57).trimEnd()}…` : text;
}

/** Plain text of a message (for titles, TTS and logs). */
export function messageText(message: Pick<SaathiUIMessage, "parts">): string {
  return message.parts
    .filter((p): p is Extract<typeof p, { type: "text" }> => p.type === "text")
    .map((p) => p.text)
    .join("\n")
    .trim();
}
