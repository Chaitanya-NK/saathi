import { ChatView } from "@/components/chat/chat-view";
import { idSchema } from "@/lib/api-schemas";
import { requireUserOrRedirect } from "@/server/auth/session";

export default async function NewChatPage({ searchParams }: { searchParams: Promise<{ space?: string }> }) {
  const [user, { space }] = await Promise.all([requireUserOrRedirect(), searchParams]);
  const initialSpaceId = space && idSchema.safeParse(space).success ? space : null;
  return (
    <ChatView key={initialSpaceId ?? "new"} initialSpaceId={initialSpaceId} userFirstName={firstName(user.name)} />
  );
}

function firstName(name: string): string {
  return name.split(/\s+/)[0] || "there";
}
