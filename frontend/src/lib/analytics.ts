import { createApiClient } from "@/lib/api/client";
import type { components } from "@/lib/api/types";
import { taipeiDay } from "@/lib/tarot/daily";
import type { SpreadId } from "@/lib/tarot/spreads";

type UsageEvent = components["schemas"]["UsageEventCreate"];

const VISITOR_KEY = "star-tarot:visitor";
const VISIT_DAY_KEY = "star-tarot:visit-day";

/**
 * Basic usage numbers (US-24). Only a random id for this browser, the event and the
 * spread are sent: never the question, the reading or an email (AC3). Every failure
 * is swallowed, so a blocked request or storage never affects the site (AC4).
 */
function visitorId(storage: Storage): string {
  let id = storage.getItem(VISITOR_KEY);
  if (!id) {
    id = crypto.randomUUID();
    storage.setItem(VISITOR_KEY, id);
  }
  return id;
}

type Send = (event: UsageEvent) => Promise<unknown>;

const sendToApi: Send = (body) =>
  createApiClient(async () => undefined).POST("/api/v1/usage-events", {
    body,
    keepalive: true,
  });

async function send(
  build: (visitor: string) => UsageEvent | null,
  storage: () => Storage,
  post: Send,
) {
  try {
    const event = build(visitorId(storage()));
    if (event) await post(event);
  } catch {
    // Blocked by the browser, storage disabled or offline: not counted, nothing breaks.
  }
}

/** One visit per browser per Taiwan day. */
export function trackVisit(
  now = new Date(),
  storage: () => Storage = () => localStorage,
  post: Send = sendToApi,
) {
  return send(
    (visitor) => {
      const today = taipeiDay(now);
      if (storage().getItem(VISIT_DAY_KEY) === today) return null;
      storage().setItem(VISIT_DAY_KEY, today);
      return { visitor_id: visitor, event: "visit" };
    },
    storage,
    post,
  );
}

/** A spread was drawn to the end. */
export function trackReading(
  spread: SpreadId,
  storage: () => Storage = () => localStorage,
  post: Send = sendToApi,
) {
  return send(
    (visitor) => ({ visitor_id: visitor, event: "reading_completed", spread }),
    storage,
    post,
  );
}
