"use client";

import useSWR from "swr";

import { fetcher } from "@/lib/api-client";
import type { ChatSummary, SourceSummary, SpaceSummary, UsageSummary } from "@/lib/api-schemas";

export function useChats() {
  return useSWR<{ chats: ChatSummary[] }>("/api/chats", fetcher);
}

export function useSpaces() {
  return useSWR<{ spaces: SpaceSummary[] }>("/api/spaces", fetcher);
}

export function useSpace(spaceId: string | null) {
  return useSWR<{ space: { id: string; name: string; color: string; language: string }; sources: SourceSummary[] }>(
    spaceId ? `/api/spaces/${spaceId}` : null,
    fetcher,
    {
      // Poll while anything is still processing.
      refreshInterval: (data) => (data?.sources.some((s) => s.status === "processing") ? 2000 : 0),
    },
  );
}

export function useUsage() {
  return useSWR<{ usage: UsageSummary }>("/api/usage", fetcher, { refreshInterval: 60_000 });
}

export interface JobView {
  id: string;
  sourceId: string;
  status: "queued" | "processing" | "ready" | "failed";
  progress: number;
  message?: string;
  error?: string;
}

export function useJob(jobId: string | null) {
  return useSWR<{ job: JobView }>(jobId ? `/api/jobs/${jobId}` : null, fetcher, {
    refreshInterval: (data) => (data && (data.job.status === "ready" || data.job.status === "failed") ? 0 : 1500),
  });
}
