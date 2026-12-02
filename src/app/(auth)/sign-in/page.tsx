import type { Metadata } from "next";

import { Logo } from "@/components/ui/logo";

import { SignInButtons } from "./sign-in-buttons";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main className="bg-paper flex min-h-dvh items-center justify-center px-4">
      <div className="border-line bg-surface flex w-full max-w-sm flex-col items-center gap-7 rounded-3xl border p-8 text-center">
        <Logo />
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-2xl font-semibold">Welcome to Saathi</h1>
          <p className="text-muted text-sm">
            Answers from your documents and the web, with sources you can check. Speak or type in your language.
          </p>
        </div>
        <SignInButtons />
        <p className="text-muted text-xs">
          By continuing you agree that answers may be imperfect; always check the sources.
        </p>
      </div>
    </main>
  );
}
