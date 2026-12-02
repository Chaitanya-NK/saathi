"use client";

import { Check, Copy, ThumbsDown, ThumbsUp, Volume2, VolumeX } from "lucide-react";
import { memo, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { Spinner } from "@/components/ui/spinner";
import { api, ApiError } from "@/lib/api-client";
import type { SaathiUIMessage } from "@/lib/chat-types";

import { Markdown } from "./markdown";
import { collectSources, detectSpeechLanguage, messageText, speakableText, toolActivities } from "./message-utils";
import { ToolBadges } from "./tool-badges";

interface MessageProps {
  message: SaathiUIMessage;
  streaming: boolean;
  activeCitation: number | null;
  onCitation: (messageId: string, n: number) => void;
  onError: (message: string) => void;
  /** Read-only mode for shared chats: no feedback or voice actions. */
  readOnly?: boolean;
}

export const Message = memo(function Message({
  message,
  streaming,
  activeCitation,
  onCitation,
  onError,
  readOnly,
}: MessageProps) {
  if (message.role === "user") {
    return (
      <div className="bg-ink text-paper max-w-[85%] self-end rounded-[18px] rounded-br-[4px] px-4 py-3 leading-relaxed whitespace-pre-wrap">
        {messageText(message)}
      </div>
    );
  }
  return (
    <AssistantMessage
      message={message}
      streaming={streaming}
      activeCitation={activeCitation}
      onCitation={onCitation}
      onError={onError}
      readOnly={readOnly}
    />
  );
});

function AssistantMessage({ message, streaming, activeCitation, onCitation, onError, readOnly }: MessageProps) {
  const sources = useMemo(() => collectSources(message), [message]);
  const available = useMemo(() => new Set(sources.keys()), [sources]);
  const activities = useMemo(() => toolActivities(message), [message]);
  const text = messageText(message);
  const waiting = streaming && !text && activities.every((a) => a.state !== "running");

  return (
    <div className="flex gap-3.5">
      <Logo withWordmark={false} className="shrink-0 self-start" />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <ToolBadges activities={activities} />
        {waiting && <Spinner label="Thinking" className="text-muted" />}
        {text && (
          <div className="text-ink text-[15px]">
            <Markdown
              text={text}
              available={available}
              activeCitation={activeCitation}
              onCitation={(n) => onCitation(message.id, n)}
            />
          </div>
        )}
        {!streaming && text && !readOnly && <MessageActions messageId={message.id} text={text} onError={onError} />}
      </div>
    </div>
  );
}

function MessageActions({
  messageId,
  text,
  onError,
}: {
  messageId: string;
  text: string;
  onError: (m: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [rating, setRating] = useState<"up" | "down" | null>(null);
  const [speaking, setSpeaking] = useState<"idle" | "loading" | "playing">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  async function copy() {
    await navigator.clipboard.writeText(text.replace(/\[(\d{1,2})\]/g, ""));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function rate(value: "up" | "down") {
    const previous = rating;
    setRating(value);
    try {
      await api("/api/feedback", { method: "POST", json: { messageId, rating: value } });
    } catch {
      setRating(previous);
      onError("Could not save feedback.");
    }
  }

  async function speak() {
    if (speaking === "playing") {
      audioRef.current?.pause();
      setSpeaking("idle");
      return;
    }
    const spoken = speakableText(text);
    setSpeaking("loading");
    try {
      const res = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: spoken, language: detectSpeechLanguage(spoken) }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new ApiError(res.status, "TTS", body?.error?.message ?? "Read-aloud failed.");
      }
      const url = URL.createObjectURL(await res.blob());
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        setSpeaking("idle");
      };
      await audio.play();
      setSpeaking("playing");
    } catch (err) {
      setSpeaking("idle");
      onError(err instanceof ApiError ? err.message : "Read-aloud failed.");
    }
  }

  const canRate = messageId.startsWith("msg");

  return (
    <div className="text-muted -ml-2 flex gap-1">
      <Button variant="ghost" size="icon-sm" aria-label={copied ? "Copied" : "Copy answer"} onClick={copy}>
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={speaking === "playing" ? "Stop reading" : "Read aloud"}
        onClick={speak}
        disabled={speaking === "loading"}
      >
        {speaking === "loading" ? (
          <Spinner label="Preparing audio" />
        ) : speaking === "playing" ? (
          <VolumeX className="size-4" />
        ) : (
          <Volume2 className="size-4" />
        )}
      </Button>
      {canRate && (
        <>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Good answer"
            aria-pressed={rating === "up"}
            onClick={() => rate("up")}
          >
            <ThumbsUp className={rating === "up" ? "text-accent size-4 fill-current" : "size-4"} />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Bad answer"
            aria-pressed={rating === "down"}
            onClick={() => rate("down")}
          >
            <ThumbsDown className={rating === "down" ? "text-accent size-4 fill-current" : "size-4"} />
          </Button>
        </>
      )}
    </div>
  );
}
