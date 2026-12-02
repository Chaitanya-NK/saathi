"use client";

import { AlertCircle, Check, FileText, Link2, Trash2, Upload, SquarePlay } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useSWRConfig } from "swr";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useJob, useSpace } from "@/hooks/use-api";
import { api, ApiError } from "@/lib/api-client";
import type { IngestAccepted, SourceSummary } from "@/lib/api-schemas";
import { cn } from "@/lib/utils";

const TYPE_ICON: Record<SourceSummary["type"], React.ReactNode> = {
  pdf: <FileText className="size-[18px]" aria-hidden />,
  text: <FileText className="size-[18px]" aria-hidden />,
  url: <Link2 className="size-[18px]" aria-hidden />,
  youtube: <SquarePlay className="size-[18px]" aria-hidden />,
};

export function SpaceDetail({ spaceId }: { spaceId: string }) {
  const { data, error, isLoading, mutate } = useSpace(spaceId);
  const { mutate: globalMutate } = useSWRConfig();
  const router = useRouter();
  const [jobs, setJobs] = useState<Record<string, string>>({}); // sourceId → jobId
  const [message, setMessage] = useState<string | null>(null);

  async function afterAccepted(accepted: IngestAccepted) {
    setJobs((j) => ({ ...j, [accepted.sourceId]: accepted.jobId }));
    await mutate();
    void globalMutate("/api/spaces");
  }

  async function removeSource(id: string) {
    await api(`/api/sources/${id}`, { method: "DELETE" });
    await mutate();
    void globalMutate("/api/spaces");
  }

  async function removeSpace() {
    if (!window.confirm("Delete this Space and all its sources? This cannot be undone.")) return;
    await api(`/api/spaces/${spaceId}`, { method: "DELETE" });
    await globalMutate("/api/spaces");
    router.push("/spaces");
  }

  if (isLoading)
    return (
      <div className="p-10">
        <Spinner />
      </div>
    );
  if (error || !data) {
    return (
      <p className="text-danger p-10">{error instanceof ApiError ? error.message : "Could not load this Space."}</p>
    );
  }

  const { space, sources } = data;
  const ready = sources.filter((s) => s.status === "ready").length;
  const processing = sources.filter((s) => s.status === "processing").length;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-7 px-4 py-9 sm:px-10">
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2.5">
            <span aria-hidden className="size-3.5 rounded" style={{ backgroundColor: space.color }} />
            <h1 className="font-display text-3xl font-semibold">{space.name}</h1>
          </div>
          <p className="text-muted">
            {sources.length} source{sources.length === 1 ? "" : "s"} · {ready} ready
            {processing > 0 ? ` · ${processing} processing` : ""}
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="danger" onClick={removeSpace}>
            <Trash2 className="size-4" aria-hidden /> Delete
          </Button>
          <Link href={`/?space=${spaceId}`} className={buttonVariants({ variant: "primary", size: "md" })}>
            Chat with this Space
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <UploadZone spaceId={spaceId} onAccepted={afterAccepted} onError={setMessage} />
        <LinkForm spaceId={spaceId} onAccepted={afterAccepted} onError={setMessage} />
      </div>
      {message && (
        <p role="alert" className="text-danger flex items-center gap-2 text-sm">
          <AlertCircle className="size-4" aria-hidden /> {message}
        </p>
      )}

      <section aria-label="Sources" className="border-line bg-surface overflow-hidden rounded-2xl border">
        {sources.length === 0 ? (
          <p className="text-muted p-6">No sources yet. Upload a PDF or add a link to get started.</p>
        ) : (
          <ul>
            {sources.map((s) => (
              <SourceRow key={s.id} source={s} jobId={jobs[s.id] ?? null} onRemove={() => removeSource(s.id)} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function UploadZone({
  spaceId,
  onAccepted,
  onError,
}: {
  spaceId: string;
  onAccepted: (a: IngestAccepted) => Promise<void>;
  onError: (m: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(0);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    onError(null);
    for (const file of Array.from(files)) {
      setUploading((n) => n + 1);
      try {
        const form = new FormData();
        form.append("file", file);
        await onAccepted(await api<IngestAccepted>(`/api/spaces/${spaceId}/sources`, { method: "POST", body: form }));
      } catch (err) {
        onError(`${file.name}: ${err instanceof ApiError ? err.message : "upload failed"}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void upload(e.dataTransfer.files);
      }}
      className={cn(
        "bg-surface flex items-center gap-4 rounded-2xl border-[1.5px] border-dashed p-6 lg:col-span-2",
        dragging ? "border-accent bg-accent-soft" : "border-line-strong",
      )}
    >
      <span className="bg-accent-soft text-accent flex size-12 shrink-0 items-center justify-center rounded-xl">
        {uploading > 0 ? <Spinner className="size-5" label="Uploading" /> : <Upload className="size-5" aria-hidden />}
      </span>
      <div className="flex flex-col gap-1">
        <span className="font-semibold">Drop PDFs or text files here</span>
        <span className="text-muted text-[13px]">Up to 20 MB each. Page numbers are kept for citations.</span>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,text/plain,text/markdown,.md,.txt"
        multiple
        className="sr-only"
        aria-label="Choose files to upload"
        onChange={(e) => {
          void upload(e.target.files);
          e.target.value = "";
        }}
      />
      <Button className="ml-auto" onClick={() => inputRef.current?.click()}>
        Browse files
      </Button>
    </div>
  );
}

function LinkForm({
  spaceId,
  onAccepted,
  onError,
}: {
  spaceId: string;
  onAccepted: (a: IngestAccepted) => Promise<void>;
  onError: (m: string | null) => void;
}) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setBusy(true);
    onError(null);
    try {
      const kind = /youtu\.?be/.test(url) ? "youtube" : "url";
      await onAccepted(
        await api<IngestAccepted>(`/api/spaces/${spaceId}/sources`, {
          method: "POST",
          json: { kind, url: url.trim() },
        }),
      );
      setUrl("");
    } catch (err) {
      onError(err instanceof ApiError ? err.message : "Could not add that link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="border-line bg-surface flex flex-col gap-2.5 rounded-2xl border p-5">
      <label htmlFor="add-link" className="text-sm font-semibold">
        Add a web page or YouTube link
      </label>
      <div className="flex gap-2">
        <Input
          id="add-link"
          type="url"
          required
          placeholder="https://"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <Button type="submit" variant="dark" disabled={busy}>
          {busy ? <Spinner /> : "Add"}
        </Button>
      </div>
    </form>
  );
}

function SourceRow({
  source,
  jobId,
  onRemove,
}: {
  source: SourceSummary;
  jobId: string | null;
  onRemove: () => Promise<void>;
}) {
  const { data: jobData } = useJob(source.status === "processing" ? jobId : null);
  const job = jobData?.job;
  const [removing, setRemoving] = useState(false);
  const progress = job?.progress ?? 0;

  const details = [
    source.type === "pdf" ? "PDF" : source.type === "youtube" ? "YouTube" : source.type === "url" ? "Web page" : "Text",
    source.pages ? `${source.pages} pages` : null,
    source.chunkCount ? `${source.chunkCount} passages` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="border-line grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-t px-5 py-4 first:border-t-0 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_minmax(0,2fr)_auto]">
      <div className="flex min-w-0 items-center gap-3">
        <span className="bg-accent-soft text-accent flex size-9 shrink-0 items-center justify-center rounded-[10px]">
          {TYPE_ICON[source.type]}
        </span>
        <span className="truncate font-medium">{source.title}</span>
      </div>
      <span className="text-muted hidden text-sm sm:block">{details}</span>
      <div className="hidden sm:block">
        {source.status === "ready" && (
          <span className="text-success inline-flex items-center gap-1.5 text-sm font-medium">
            <Check className="size-4" aria-hidden /> Ready
          </span>
        )}
        {source.status === "processing" && (
          <div className="flex flex-col gap-1.5">
            <span className="text-accent-strong text-sm font-medium">Processing{job ? ` · ${progress}%` : ""}</span>
            <div
              role="progressbar"
              aria-label={`Processing ${source.title}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="bg-sand-strong h-1.5 rounded-full"
            >
              <div
                className="bg-accent h-1.5 rounded-full transition-[width]"
                style={{ width: `${Math.max(progress, 4)}%` }}
              />
            </div>
            {job?.message && <span className="text-muted text-xs">{job.message}</span>}
          </div>
        )}
        {source.status === "failed" && (
          <div className="flex flex-col gap-1">
            <span className="text-danger inline-flex items-center gap-1.5 text-sm font-medium">
              <AlertCircle className="size-4" aria-hidden /> Failed
            </span>
            {source.error && <span className="text-muted text-xs">{source.error}</span>}
          </div>
        )}
      </div>
      <Button
        size="sm"
        disabled={removing}
        onClick={async () => {
          setRemoving(true);
          try {
            await onRemove();
          } finally {
            setRemoving(false);
          }
        }}
      >
        {removing ? <Spinner /> : "Remove"}
      </Button>
    </li>
  );
}
