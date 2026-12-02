"use client";

import { LogOut, Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { useChats, useSpaces, useUsage } from "@/hooks/use-api";
import { signOut } from "@/lib/auth-client";
import { cn, initials } from "@/lib/utils";

export interface SidebarUser {
  name: string;
  email: string;
  image: string | null;
}

export function Sidebar({ user }: { user: SidebarUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: chatsData } = useChats();
  const { data: spacesData } = useSpaces();
  const { data: usageData } = useUsage();
  const [query, setQuery] = useState("");

  const chats = useMemo(() => {
    const all = chatsData?.chats ?? [];
    const q = query.trim().toLowerCase();
    return q ? all.filter((c) => c.title.toLowerCase().includes(q)) : all;
  }, [chatsData, query]);

  const usage = usageData?.usage;
  const used = usage ? usage.limit - usage.remaining : 0;

  return (
    <aside className="border-line bg-sand flex h-full flex-col gap-5 overflow-y-auto border-r px-4 py-5">
      <Link href="/" className="px-1.5" aria-label="Saathi home">
        <Logo />
      </Link>

      <Link href="/" className={cn(buttonVariants({ variant: "dark", size: "lg" }), "w-full rounded-xl")}>
        <Plus className="size-[18px]" aria-hidden />
        New chat
      </Link>

      <label className="border-line bg-surface text-muted flex h-10 items-center gap-2 rounded-[10px] border px-3">
        <Search className="size-4" aria-hidden />
        <span className="sr-only">Search chats</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search chats"
          className="text-ink placeholder:text-muted w-full bg-transparent text-sm outline-none"
        />
      </label>

      <nav aria-label="Spaces" className="flex flex-col gap-1">
        <div className="flex items-center justify-between px-2 pb-1.5">
          <span className="text-muted text-xs font-semibold tracking-wider uppercase">Spaces</span>
          <Link href="/spaces" className="text-accent hover:text-accent-strong text-xs font-medium">
            Manage
          </Link>
        </div>
        {(spacesData?.spaces ?? []).map((space) => {
          const active = pathname === `/spaces/${space.id}`;
          return (
            <Link
              key={space.id}
              href={`/spaces/${space.id}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "text-ink hover:bg-surface flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm",
                active && "bg-accent-soft font-medium",
              )}
            >
              <span aria-hidden className="size-2.5 rounded-[3px]" style={{ backgroundColor: space.color }} />
              <span className="truncate">{space.name}</span>
              <span className="text-muted ml-auto text-xs">{space.readyCount}</span>
            </Link>
          );
        })}
        {spacesData && spacesData.spaces.length === 0 && (
          <Link
            href="/spaces"
            className="border-line-strong text-muted hover:text-ink rounded-lg border border-dashed px-2 py-2 text-sm"
          >
            Create your first Space
          </Link>
        )}
      </nav>

      <nav aria-label="Recent chats" className="flex min-h-0 flex-col gap-0.5">
        <span className="text-muted px-2 pb-1.5 text-xs font-semibold tracking-wider uppercase">Recent</span>
        {chats.map((chat) => {
          const active = pathname === `/c/${chat.id}`;
          return (
            <Link
              key={chat.id}
              href={`/c/${chat.id}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "text-ink-soft hover:bg-surface truncate rounded-lg px-2 py-2 text-sm",
                active && "border-line bg-surface text-ink border font-medium",
              )}
            >
              {chat.title}
            </Link>
          );
        })}
        {chatsData && chats.length === 0 && <p className="text-muted px-2 text-sm">No chats yet.</p>}
      </nav>

      <div className="border-line mt-auto flex flex-col gap-2.5 border-t px-2 pt-3">
        {usage && (
          <>
            <p className="text-muted text-xs">
              {used} of {usage.limit} messages used today
            </p>
            <div
              className="bg-line h-1.5 rounded-full"
              role="progressbar"
              aria-label="Daily messages used"
              aria-valuemin={0}
              aria-valuemax={usage.limit}
              aria-valuenow={used}
            >
              <div
                className="bg-accent h-1.5 rounded-full"
                style={{ width: `${Math.min(100, (used / usage.limit) * 100)}%` }}
              />
            </div>
          </>
        )}
        <div className="flex items-center gap-2.5">
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- avatar from OAuth provider
            <img src={user.image} alt="" className="size-8 rounded-full" referrerPolicy="no-referrer" />
          ) : (
            <span
              aria-hidden
              className="bg-info flex size-8 items-center justify-center rounded-full text-xs font-semibold text-white"
            >
              {initials(user.name)}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{user.name}</span>
          <button
            type="button"
            aria-label="Sign out"
            className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
            onClick={() => signOut({ fetchOptions: { onSuccess: () => router.push("/sign-in") } })}
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </aside>
  );
}
