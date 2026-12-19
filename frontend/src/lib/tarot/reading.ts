import type { DrawnCard } from "@/lib/api/client";
import type { AiReadingRequest } from "@/lib/api/stream";

import type { ReaderId } from "./readers";
import type { PileCard } from "./shuffle";
import type { Spread, SpreadId } from "./spreads";

/** The drawn cards in spread order: position id, card id and orientation (US-13 AC2). */
export function drawnCards(
  spread: Spread,
  pile: PileCard[],
  picked: number[],
): DrawnCard[] {
  return picked.map((index, slot) => ({
    position: spread.positions[slot].id,
    card_id: pile[index].cardId,
    reversed: pile[index].orientation === "reversed",
  }));
}

/**
 * What the AI reader is sent: only ids, orientation and the question (SEC-03).
 * The one place both the reading flow and the history page build it (R5).
 */
export function toAiRequest(reading: {
  reader: ReaderId;
  spread: SpreadId;
  question: string;
  cards: { card_id: string; reversed?: boolean }[];
}): AiReadingRequest {
  return {
    reader: reading.reader,
    spread: reading.spread,
    question: reading.question.trim(),
    cards: reading.cards.map(({ card_id, reversed }) => ({
      card_id,
      reversed: reversed ?? false,
    })),
  };
}
