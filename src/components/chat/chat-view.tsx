"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, generateId } from "ai";
import { AlertCircle, Share2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSWRConfig } from "swr";

import { Button } from "@/components/ui/button";
import { useSpaces } from "@/hooks/use-api";
import { api, ApiError } from "@/lib/api-client";
import type { SaathiUIMessage } from "@/lib/chat-types";

import { CitationPanel } from "./citation-panel";
import { Composer } from "./composer";
import { EmptyState } from "./empty-state";
import { Message } from "./message";
import { collectSources } from "./message-utils";

interface ChatViewProps {
  /** Existing chat id; omitted for a new chat. */
  chatId?: string;
  initialMessages?: SaathiUIMessage[];
  initialTitle?: string;
  initialSpaceId?: string | null;
  userFirstName: string;
}

export function ChatView({
  chatId,
  initialMessages = [],
  initialTitle,
  initialSpaceId = null,
  userFirstName,
}: ChatViewProps) {
  // A new chat gets its id up front so the first request can create it server-side.
  const [id] = useState(() => chatId ?? generateId());
  const [spaceId, setSpaceId] = useState<string | null>(initialSpaceId);
  const [webSearch, setWebSearch] = useState(true);
  const [input, setInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [citation, setCitation] = useState<{ messageId: string; n: number } | null>(null);
  const { mutate } = useSWRConfig();
  const { data: spacesData } = useSpaces();

  // Created once. Per-message options (Space, web search) arrive via `body` on each send.
  const [transport] = useState(
    () =>
      new DefaultChatTransport<SaathiUIMessage>({
        api: "/api/chat",
        // Send only the newest message; the server loads history from the database.
        prepareSendMessagesRequest: ({ id: requestId, messages, body }) => ({
          body: { ...body, id: requestId, message: messages.at(-1) },
        }),
      }),
  );

  const { messages, sendMessage, status, stop, error, clearError } = useChat<SaathiUIMessage>({
    id,
    messages: initialMessages,
    transport,
    onFinish: () => {
      void mutate("/api/chats");
      void mutate("/api/usage");
    },
  });

  const busy = status === "submitted" || status === "streaming";
  const started = messages.length > 0;
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: status === "streaming" ? "auto" : "smooth", block: "end" });
  }, [messages, status]);

  function submit(text = input) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    clearError();
    setNotice(null);
    if (!chatId && messages.length === 0) {
      // Give the new chat a real URL without remounting this component.
      window.history.replaceState(null, "", `/c/${id}`);
    }
    void sendMessage({ text: trimmed }, { body: { spaceId, webSearch: webSearch ? "auto" : "off" } });
    setInput("");
  }

  const citationSources = useMemo(() => {
    if (!citation) return [];
    const message = messages.find((m) => m.id === citation.messageId);
    return message ? [...collectSources(message).values()].sort((a, b) => a.n - b.n) : [];
  }, [citation, messages]);

  const errorMessage = error ? friendlyError(error) : notice;
  const spaces = spacesData?.spaces ?? [];
  const currentSpace = spaces.find((s) => s.id === spaceId);

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        {started && (
          <ChatHeader
            chatId={id}
            title={initialTitle}
            spaceName={currentSpace?.name}
            spaceColor={currentSpace?.color}
          />
        )}

        <div className="flex-1 overflow-y-auto">
          {started ? (
            <div className="mx-auto flex w-full max-w-[780px] flex-col gap-7 px-4 py-8 sm:px-7">
              {messages.map((m, i) => (
                <Message
                  key={m.id}
                  message={m}
                  streaming={busy && i === messages.length - 1}
                  activeCitation={citation?.messageId === m.id ? citation.n : null}
                  onCitation={(messageId, n) => setCitation({ messageId, n })}
                  onError={setNotice}
                />
              ))}
              <div ref={bottomRef} />
            </div>
          ) : (
            <EmptyState firstName={userFirstName} onPick={(text) => submit(text)} />
          )}
        </div>

        <div className="mx-auto w-full max-w-[780px] px-4 pb-5 sm:px-7">
          {errorMessage && (
            <div
              role="alert"
              className="border-line bg-surface text-danger mb-3 flex items-start gap-2 rounded-xl border p-3 text-sm"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="flex-1">{errorMessage}</span>
            </div>
          )}
          <Composer
            value={input}
            onChange={setInput}
            onSubmit={() => submit()}
            onStop={() => void stop()}
            onError={setNotice}
            busy={busy}
            webSearch={webSearch}
            onToggleWeb={() => setWebSearch((v) => !v)}
            autoFocus={!started}
            placeholder={started ? "Ask a follow-up…" : undefined}
            leading={
              <label className="flex items-center">
                <span className="sr-only">Answer from</span>
                <select
                  value={spaceId ?? ""}
                  disabled={started}
                  onChange={(e) => setSpaceId(e.target.value || null)}
                  title={started ? "A chat's Space is fixed once it starts" : "Choose what Saathi answers from"}
                  className="border-line bg-surface text-ink h-9 max-w-52 rounded-[10px] border px-2.5 text-sm disabled:opacity-70"
                >
                  <option value="">All my Spaces + web</option>
                  {spaces.map((s) => (
                    <option key={s.id} value={s.id}>
                      Space: {s.name}
                    </option>
                  ))}
                </select>
              </label>
            }
          />
          <p className="text-muted pt-2.5 text-center text-xs">Saathi can make mistakes. Check the cited sources.</p>
        </div>
      </div>

      {citation && citationSources.length > 0 && (
        <CitationPanel
          sources={citationSources}
          selected={citation.n}
          onSelect={(n) => setCitation({ ...citation, n })}
          onClose={() => setCitation(null)}
        />
      )}
    </div>
  );
}

function ChatHeader({
  chatId,
  title,
  spaceName,
  spaceColor,
}: {
  chatId: string;
  title?: string;
  spaceName?: string;
  spaceColor?: string;
}) {
  const [shareState, setShareState] = useState<"idle" | "busy" | "copied">("idle");

  async function share() {
    setShareState("busy");
    try {
      const { chat } = await api<{ chat: { shareSlug: string | null } }>(`/api/chats/${chatId}`, {
        method: "PATCH",
        json: { isPublic: true },
      });
      if (chat.shareSlug) await navigator.clipboard.writeText(`${window.location.origin}/share/${chat.shareSlug}`);
      setShareState("copied");
      setTimeout(() => setShareState("idle"), 2000);
    } catch {
      setShareState("idle");
    }
  }

  return (
    <header className="border-line flex flex-wrap items-center gap-3 border-b px-4 py-3.5 sm:px-7">
      <h1 className="truncate text-base font-semibold">{title ?? "New chat"}</h1>
      {spaceName && (
        <span className="border-accent-line bg-accent-soft text-accent-strong inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium">
          <span aria-hidden className="size-2 rounded-[2px]" style={{ backgroundColor: spaceColor }} />
          Space: {spaceName}
        </span>
      )}
      <Button className="ml-auto" size="sm" onClick={share} disabled={shareState === "busy"}>
        <Share2 className="size-4" aria-hidden />
        {shareState === "copied" ? "Link copied" : "Share"}
      </Button>
    </header>
  );
}

function friendlyError(error: Error): string {
  // useChat surfaces the server's JSON error body as the message text.
  try {
    const parsed = JSON.parse(error.message) as { error?: { message?: string } };
    if (parsed.error?.message) return parsed.error.message;
  } catch {
    /* not JSON */
  }
  if (error instanceof ApiError) return error.message;
  return error.message || "Something went wrong. Please try again.";
}
