import { describe, expect, it } from "vitest";

import type { SavedReading } from "@/lib/history/types";

import { findTodaysDaily, taipeiDay } from "./daily";

const reading = (over: Partial<SavedReading>): SavedReading => ({
  id: "r1",
  created_at: "2026-12-17T02:00:00Z",
  question: "今日指引",
  spread: "daily",
  reader: "fool",
  cards: [{ position: "today", card_id: "sun", reversed: false }],
  interpretation: "今天適合把話說清楚。",
  suggestions: [],
  follow_ups: [],
  ...over,
});

describe("daily card", () => {
  it("US-25 AC2: a daily card drawn earlier today is found again", () => {
    const found = findTodaysDaily(
      [reading({ id: "three", spread: "three" }), reading({ id: "today" })],
      new Date("2026-12-17T10:00:00Z"),
    );

    expect(found?.id).toBe("today");
  });

  it("US-25 AC3: the day turns over at midnight Taiwan time, not UTC", () => {
    // 23:59 on the 17th in Taiwan, then 00:01 on the 18th.
    const lateLastNight = reading({ created_at: "2026-12-17T15:59:00Z" });

    expect(taipeiDay("2026-12-17T15:59:00Z")).toBe("2026-12-17");
    expect(taipeiDay("2026-12-17T16:01:00Z")).toBe("2026-12-18");
    expect(
      findTodaysDaily([lateLastNight], new Date("2026-12-17T16:01:00Z")),
    ).toBeNull();
    expect(
      findTodaysDaily([lateLastNight], new Date("2026-12-17T15:59:30Z"))?.id,
    ).toBe("r1");
  });
});
