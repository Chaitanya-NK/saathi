import type { Metadata } from "next";

import { SpacesOverview } from "@/components/spaces/spaces-overview";

export const metadata: Metadata = { title: "Spaces" };

export default function SpacesPage() {
  return <SpacesOverview />;
}
