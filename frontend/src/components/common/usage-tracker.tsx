"use client";

import { useEffect } from "react";

import { trackVisit } from "@/lib/analytics";

/** Counts one visit per browser per day for the usage page (US-24); renders nothing. */
export function UsageTracker() {
  useEffect(() => {
    void trackVisit();
  }, []);
  return null;
}
