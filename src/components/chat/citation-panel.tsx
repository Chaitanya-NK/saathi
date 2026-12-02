"use client";

import { ExternalLink, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { CitationSource } from "@/lib/chat-types";
import { cn, hostnameOf } from "@/lib/utils";

interface CitationPanelProps {
  sources: CitationSource[];
  selected: number;
  onSelect: (n: number) => void;
  onClose: () => void;
}

/** Right-hand drawer on desktop, bottom sheet on mobile. */
export function CitationPanel({ sources, selected, onSelect, onClose }: CitationPanelProps) {
  const current = sources.find((s) => s.n === selected) ?? sources[0];
  if (!current) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Close sources"
        onClick={onClose}
        className="fixed inset-0 z-30 bg-black/35 lg:hidden"
      />
      <section
        aria-label="Sources"
        className={cn(
          "bg-surface fixed inset-x-0 bottom-0 z-40 flex max-h-[75dvh] flex-col gap-4 overflow-y-auto rounded-t-3xl p-5",
          "lg:border-line lg:static lg:z-auto lg:max-h-none lg:w-[380px] lg:shrink-0 lg:rounded-none lg:border-l",
        )}
      >
        <div aria-hidden className="bg-line-strong mx-auto h-1.5 w-10 rounded-full lg:hidden" />
        <div className="flex items-center gap-2.5">
          <span className="bg-accent inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-[13px] font-semibold text-white">
            {current.n}
          </span>
          <h2 className="text-[15px] font-semibold">Source</h2>
          <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label="Close sources" onClick={onClose}>
            <X className="size-[18px]" />
          </Button>
        </div>

        <article className="border-line bg-paper flex flex-col gap-2.5 rounded-2xl border p-4">
          <span className="bg-sand-strong text-ink-soft self-start rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase">
            {current.kind === "doc" ? "Your document" : "Web"}
          </span>
          <h3 className="leading-snug font-semibold">{current.title}</h3>
          <p className="text-muted text-[13px]">
            {current.page ? `Page ${current.page}` : current.url ? hostnameOf(current.url) : "Pasted text"}
          </p>
          <blockquote className="bg-accent-soft text-ink rounded-xl p-3 text-sm leading-relaxed whitespace-pre-line">
            {current.snippet}
          </blockquote>
          {current.url && (
            <a
              href={current.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent hover:text-accent-strong inline-flex items-center gap-1.5 text-sm font-medium"
            >
              Open source <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
        </article>

        {sources.length > 1 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-muted text-xs font-semibold tracking-wider uppercase">All sources in this answer</h3>
            {sources.map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => onSelect(s.n)}
                aria-pressed={s.n === current.n}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border p-2.5 text-left",
                  s.n === current.n ? "border-accent-line bg-accent-soft" : "border-line bg-surface hover:bg-sand",
                )}
              >
                <span className="bg-sand-strong text-ink-soft inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-md text-xs font-semibold">
                  {s.n}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{s.title}</span>
                  <span className="text-muted text-xs">
                    {s.kind === "doc"
                      ? s.page
                        ? `Page ${s.page}`
                        : "Your document"
                      : s.url
                        ? hostnameOf(s.url)
                        : "Web"}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
