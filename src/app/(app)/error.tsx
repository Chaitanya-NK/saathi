"use client";

import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 p-10 text-center">
      <h1 className="font-display text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted max-w-md">
        This page hit an unexpected error. Try again; if it keeps happening, share the reference below.
      </p>
      {error.digest && <code className="bg-sand-strong rounded px-2 py-1 text-xs">{error.digest}</code>}
      <Button variant="primary" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
