import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SpaceDetail } from "@/components/spaces/space-detail";
import { idSchema } from "@/lib/api-schemas";

export const metadata: Metadata = { title: "Space" };

export default async function SpacePage({ params }: { params: Promise<{ spaceId: string }> }) {
  const { spaceId } = await params;
  if (!idSchema.safeParse(spaceId).success) notFound();
  return <SpaceDetail key={spaceId} spaceId={spaceId} />;
}
