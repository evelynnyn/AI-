"use client";

import { useReadingStore } from "@/hooks/use-reading-store";

import { CardCollection } from "./card-collection";

/** Collection for guests (this browser) and signed-in users (cloud) (US-28). */
export function CollectionPage() {
  return <CardCollection store={useReadingStore()} />;
}
