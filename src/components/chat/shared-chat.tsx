"use client";

import { useMemo, useState } from "react";

import type { SaathiUIMessage } from "@/lib/chat-types";

import { CitationPanel } from "./citation-panel";
import { Message } from "./message";
import { collectSources } from "./message-utils";

/** Read-only view of a publicly shared chat, with working citations. */
export function SharedChat({ title, messages }: { title: string; messages: SaathiUIMessage[] }) {
  const [citation, setCitation] = useState<{ messageId: string; n: number } | null>(null);

  const sources = useMemo(() => {
    if (!citation) return [];
    const m = messages.find((x) => x.id === citation.messageId);
    return m ? [...collectSources(m).values()].sort((a, b) => a.n - b.n) : [];
  }, [citation, messages]);

  return (
    <div className="flex">
      <div className="mx-auto flex w-full max-w-[780px] flex-col gap-7 px-4 py-8 sm:px-7">
        <h1 className="font-display text-2xl font-semibold">{title}</h1>
        {messages.map((m) => (
          <Message
            key={m.id}
            message={m}
            streaming={false}
            readOnly
            activeCitation={citation?.messageId === m.id ? citation.n : null}
            onCitation={(messageId, n) => setCitation({ messageId, n })}
            onError={() => undefined}
          />
        ))}
      </div>
      {citation && sources.length > 0 && (
        <CitationPanel
          sources={sources}
          selected={citation.n}
          onSelect={(n) => setCitation({ ...citation, n })}
          onClose={() => setCitation(null)}
        />
      )}
    </div>
  );
}
