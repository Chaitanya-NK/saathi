"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useSpaces } from "@/hooks/use-api";
import { api, ApiError } from "@/lib/api-client";

const COLORS = ["#B4530A", "#2F6FB0", "#3F7D4E", "#8A4FB0", "#A32D2D", "#5F5E5A"];

export function SpacesOverview() {
  const { data, isLoading, mutate } = useSpaces();
  const router = useRouter();
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLORS[0]!);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const { space } = await api<{ space: { id: string } }>("/api/spaces", {
        method: "POST",
        json: { name: name.trim(), color },
      });
      await mutate();
      router.push(`/spaces/${space.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the Space.");
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-9 sm:px-10">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-3xl font-semibold">Spaces</h1>
        <p className="text-muted">Group documents, links and videos so Saathi can answer from them with citations.</p>
      </div>

      <form onSubmit={create} className="border-line bg-surface flex flex-col gap-3 rounded-2xl border p-5">
        <label htmlFor="space-name" className="text-sm font-semibold">
          New Space
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <Input
            id="space-name"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Exam prep — Physics"
            className="max-w-sm flex-1"
          />
          <fieldset className="flex items-center gap-1.5">
            <legend className="sr-only">Colour</legend>
            {COLORS.map((c) => (
              <label key={c} className="cursor-pointer">
                <input
                  type="radio"
                  name="color"
                  value={c}
                  checked={color === c}
                  onChange={() => setColor(c)}
                  className="peer sr-only"
                />
                <span
                  aria-label={`Colour ${c}`}
                  className="ring-offset-surface peer-checked:ring-ink peer-focus-visible:ring-accent block size-7 rounded-lg ring-offset-2 peer-checked:ring-2 peer-focus-visible:ring-2"
                  style={{ backgroundColor: c }}
                />
              </label>
            ))}
          </fieldset>
          <Button type="submit" variant="primary" disabled={creating || !name.trim()}>
            {creating ? <Spinner /> : <Plus className="size-4" aria-hidden />}
            Create
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
      </form>

      {isLoading ? (
        <Spinner />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.spaces ?? []).map((s) => (
            <li key={s.id}>
              <Link
                href={`/spaces/${s.id}`}
                className="border-line bg-surface hover:border-line-strong hover:bg-sand flex h-full flex-col gap-3 rounded-2xl border p-5"
              >
                <span aria-hidden className="size-3.5 rounded" style={{ backgroundColor: s.color }} />
                <span className="font-semibold">{s.name}</span>
                <span className="text-muted text-sm">
                  {s.readyCount} of {s.sourceCount} source{s.sourceCount === 1 ? "" : "s"} ready
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
