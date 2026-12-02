"use client";

import { ArrowUp, Globe, Square } from "lucide-react";
import { useEffect, useRef } from "react";

import { MicButton } from "@/components/voice/mic-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  onError: (message: string) => void;
  busy: boolean;
  webSearch: boolean;
  onToggleWeb: () => void;
  placeholder?: string;
  autoFocus?: boolean;
  /** Extra controls rendered at the start of the toolbar (e.g. the Space picker). */
  leading?: React.ReactNode;
}

const MAX_ROWS_PX = 220;

export function Composer({
  value,
  onChange,
  onSubmit,
  onStop,
  onError,
  busy,
  webSearch,
  onToggleWeb,
  placeholder = "Ask anything, in English or your language…",
  autoFocus,
  leading,
}: ComposerProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  // Auto-grow up to a cap.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_ROWS_PX)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && !busy;

  return (
    <form
      className="border-line-strong bg-surface flex flex-col gap-2.5 rounded-[18px] border p-3.5 pl-4 shadow-[0_1px_0_rgba(0,0,0,0.02)]"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) onSubmit();
      }}
    >
      <label htmlFor="composer" className="sr-only">
        Message Saathi
      </label>
      <textarea
        id="composer"
        ref={ref}
        rows={2}
        value={value}
        autoFocus={autoFocus}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (canSend) onSubmit();
          }
        }}
        className="text-ink placeholder:text-muted resize-none bg-transparent text-[15px] leading-6 outline-none"
      />
      <div className="flex flex-wrap items-center gap-2">
        {leading}
        <Button
          size="sm"
          aria-pressed={webSearch}
          onClick={onToggleWeb}
          className={cn(!webSearch && "text-muted")}
          title={webSearch ? "Saathi may search the web" : "Web search is off"}
        >
          <Globe className="size-4" aria-hidden />
          Web: {webSearch ? "auto" : "off"}
        </Button>
        <div className="ml-auto flex items-center gap-2">
          <MicButton disabled={busy} onError={onError} onTranscript={(t) => onChange(value ? `${value} ${t}` : t)} />
          {busy ? (
            <Button variant="dark" size="icon" aria-label="Stop generating" onClick={onStop}>
              <Square className="size-4" />
            </Button>
          ) : (
            <Button type="submit" variant="primary" size="icon" aria-label="Send" disabled={!canSend}>
              <ArrowUp className="size-[18px]" strokeWidth={2.4} />
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
