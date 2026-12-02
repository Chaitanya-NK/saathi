import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="font-display text-3xl font-semibold">Page not found</h1>
      <p className="text-muted">The page you are looking for does not exist or is not shared with you.</p>
      <Link href="/" className={buttonVariants({ variant: "primary" })}>
        Go home
      </Link>
    </main>
  );
}
