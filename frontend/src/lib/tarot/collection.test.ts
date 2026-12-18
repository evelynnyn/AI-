import { describe, expect, it } from "vitest";

import type { SavedReading } from "@/lib/history/types";

import { collectedTarotCards } from "./collection";

const reading = (over: Partial<SavedReading>): SavedReading => ({
  id: "r1",
  created_at: "2026-12-17T02:00:00Z",
  question: "這個月的工作運勢如何？",
  spread: "three",
  reader: "fool",
  cards: [
    { position: "past", card_id: "fool", reversed: false },
    { position: "present", card_id: "tower", reversed: true },
    { position: "future", card_id: "ace-of-cups", reversed: false },
  ],
  interpretation: null,
  suggestions: [],
  follow_ups: [],
  ...over,
});

describe("collectedTarotCards", () => {
  it("US-28 AC1: every tarot card in the history is collected, reversed ones too", () => {
    const ids = collectedTarotCards([
      reading({}),
      reading({
        spread: "daily",
        cards: [{ position: "today", card_id: "sun", reversed: false }],
      }),
    ]);

    expect([...ids].sort()).toEqual(["ace-of-cups", "fool", "sun", "tower"]);
  });

  it("US-28 AC3: Lenormand readings do not unlock the tarot card with the same id", () => {
    const ids = collectedTarotCards([
      reading({
        spread: "lenormand-three",
        cards: [
          { position: "start", card_id: "sun", reversed: false },
          { position: "core", card_id: "moon", reversed: false },
          { position: "outcome", card_id: "tower", reversed: false },
        ],
      }),
      reading({ spread: "old-spread" as SavedReading["spread"] }),
    ]);

    expect(ids.size).toBe(0);
  });
});
