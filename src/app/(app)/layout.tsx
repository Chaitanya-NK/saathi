import { Suspense } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Spinner } from "@/components/ui/spinner";
import { requireUserOrRedirect } from "@/server/auth/session";

/**
 * Signed-in area. The session is read inside a Suspense boundary (required with
 * Cache Components), so the static shell streams instantly and the user loads behind it.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <AuthedShell>{children}</AuthedShell>
    </Suspense>
  );
}

async function AuthedShell({ children }: { children: React.ReactNode }) {
  const user = await requireUserOrRedirect();
  return <AppShell user={{ name: user.name, email: user.email, image: user.image }}>{children}</AppShell>;
}

function FullPageSpinner() {
  return (
    <div className="text-muted flex min-h-dvh items-center justify-center">
      <Spinner className="size-6" />
    </div>
  );
}
