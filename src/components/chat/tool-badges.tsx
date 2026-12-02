import { AlertCircle, FileText, Globe, Link2 } from "lucide-react";

import { Spinner } from "@/components/ui/spinner";
import { TOOL_LABELS, type ToolName } from "@/lib/chat-types";

import type { ToolActivity } from "./message-utils";

const ICONS: Record<ToolName, React.ReactNode> = {
  searchDocs: <FileText className="text-accent size-3.5" aria-hidden />,
  webSearch: <Globe className="text-info size-3.5" aria-hidden />,
  readUrl: <Link2 className="text-info size-3.5" aria-hidden />,
};

export function ToolBadges({ activities }: { activities: ToolActivity[] }) {
  if (activities.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="What Saathi did">
      {activities.map((a) => (
        <li
          key={a.key}
          className="border-line bg-surface text-ink-soft inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[13px]"
        >
          {a.state === "running" ? (
            <Spinner className="size-3.5" label={TOOL_LABELS[a.tool].running} />
          ) : a.state === "error" ? (
            <AlertCircle className="text-danger size-3.5" aria-hidden />
          ) : (
            ICONS[a.tool]
          )}
          {a.state === "running"
            ? TOOL_LABELS[a.tool].running
            : a.state === "error"
              ? "Tool failed"
              : TOOL_LABELS[a.tool].done(a.count)}
        </li>
      ))}
    </ul>
  );
}
