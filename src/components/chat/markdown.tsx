"use client";

import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { citationsToLinks, cn } from "@/lib/utils";

interface MarkdownProps {
  text: string;
  /** Citation numbers that exist for this message; others render as plain text. */
  available: ReadonlySet<number>;
  activeCitation: number | null;
  onCitation: (n: number) => void;
}

/**
 * Renders assistant Markdown safely (no raw HTML) and turns [n] markers into citation chips.
 */
export const Markdown = memo(function Markdown({ text, available, activeCitation, onCitation }: MarkdownProps) {
  const components: Components = {
    a({ href, children, ...props }) {
      const match = href?.match(/^#cite-(\d+)$/);
      if (match) {
        const n = Number(match[1]);
        if (!available.has(n)) return <span>[{n}]</span>;
        const active = activeCitation === n;
        return (
          <button
            type="button"
            onClick={() => onCitation(n)}
            aria-label={`Show source ${n}`}
            aria-pressed={active}
            className={cn(
              "mx-0.5 inline-flex h-5 min-w-[22px] -translate-y-px items-center justify-center rounded-md border px-1.5 align-middle text-xs font-semibold",
              active
                ? "border-accent bg-accent text-white"
                : "border-accent-line bg-accent-soft text-accent-strong hover:border-accent",
            )}
          >
            {n}
          </button>
        );
      }
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent underline underline-offset-2"
          {...props}
        >
          {children}
        </a>
      );
    },
    p: ({ children }) => <p className="my-3 leading-7 first:mt-0 last:mb-0">{children}</p>,
    ul: ({ children }) => <ul className="my-3 list-disc space-y-1 pl-6">{children}</ul>,
    ol: ({ children }) => <ol className="my-3 list-decimal space-y-1 pl-6">{children}</ol>,
    h1: ({ children }) => <h3 className="mt-5 mb-2 text-lg font-semibold">{children}</h3>,
    h2: ({ children }) => <h3 className="mt-5 mb-2 text-base font-semibold">{children}</h3>,
    h3: ({ children }) => <h4 className="mt-4 mb-2 font-semibold">{children}</h4>,
    code: ({ className, children }) =>
      className ? (
        <code className={cn("block", className)}>{children}</code>
      ) : (
        <code className="bg-sand-strong rounded px-1 py-0.5 font-mono text-[0.9em]">{children}</code>
      ),
    pre: ({ children }) => (
      <pre className="border-line bg-sand my-3 overflow-x-auto rounded-xl border p-4 font-mono text-sm leading-6">
        {children}
      </pre>
    ),
    table: ({ children }) => (
      <div className="border-line my-3 overflow-x-auto rounded-xl border">
        <table className="w-full border-collapse text-sm">{children}</table>
      </div>
    ),
    th: ({ children }) => (
      <th className="border-line bg-sand border-b px-3 py-2 text-left font-semibold">{children}</th>
    ),
    td: ({ children }) => <td className="border-line border-b px-3 py-2 align-top">{children}</td>,
    blockquote: ({ children }) => (
      <blockquote className="border-line-strong text-ink-soft my-3 border-l-2 pl-4">{children}</blockquote>
    ),
  };

  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {citationsToLinks(text)}
    </ReactMarkdown>
  );
});
