import { describe, expect, it } from "vitest";

import { drawnCards, toAiRequest } from "./reading";
import { SPREADS } from "./spreads";

describe("drawnCards", () => {
  it("US-13 AC2: each position gets its card, in spread order", () => {
    const pile = [
      { cardId: "fool", orientation: "upright" as const },
      { cardId: "sun", orientation: "reversed" as const },
      { cardId: "moon", orientation: "upright" as const },
    ];

    expect(drawnCards(SPREADS.three, pile, [2, 0, 1])).toEqual([
      { position: "past", card_id: "moon", reversed: false },
      { position: "present", card_id: "fool", reversed: false },
      { position: "future", card_id: "sun", reversed: true },
    ]);
  });
});

describe("toAiRequest", () => {
  it("SEC-03 AC1: only ids, orientation and the question are sent", () => {
    const saved = {
      id: "r1",
      reader: "fool" as const,
      spread: "three" as const,
      question: "  我該換工作嗎？ ",
      interpretation: "舊的解讀",
      cards: [
        { position: "past", card_id: "fool", reversed: true, nameZh: "愚者" },
        { position: "present", card_id: "sun" },
      ],
    };

    expect(toAiRequest(saved)).toEqual({
      reader: "fool",
      spread: "three",
      question: "我該換工作嗎？",
      cards: [
        { card_id: "fool", reversed: true },
        { card_id: "sun", reversed: false },
      ],
    });
  });
});
