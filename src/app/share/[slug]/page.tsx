import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { SharedChat } from "@/components/chat/shared-chat";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { Spinner } from "@/components/ui/spinner";
import { AppError } from "@/server/http/errors";
import { getPublicChat } from "@/server/repositories/chats";

export const metadata: Metadata = { title: "Shared chat", robots: { index: false } };

export default function SharePage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <div className="bg-paper min-h-dvh">
      <header className="border-line flex items-center gap-3 border-b px-5 py-3">
        <Link href="/" aria-label="Saathi home">
          <Logo />
        </Link>
        <Link href="/sign-in" className={`${buttonVariants({ variant: "primary", size: "sm" })} ml-auto`}>
          Try Saathi
        </Link>
      </header>
      <Suspense
        fallback={
          <div className="text-muted p-10">
            <Spinner />
          </div>
        }
      >
        <SharedChatLoader params={params} />
      </Suspense>
    </div>
  );
}

async function SharedChatLoader({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[A-Za-z0-9_-]{8,32}$/.test(slug)) notFound();
  const shared = await getPublicChat(slug).catch((err: unknown) => {
    if (err instanceof AppError && err.code === "NOT_FOUND") notFound();
    throw err;
  });
  return <SharedChat title={shared.chat.title} messages={shared.messages} />;
}
