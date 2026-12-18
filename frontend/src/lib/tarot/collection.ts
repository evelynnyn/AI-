import type { SavedReading } from "@/lib/history/types";

import { SPREADS, isSpreadId } from "./spreads";

/**
 * Tarot cards that have come up in any reading (US-28). Lenormand readings are left
 * out: some of their ids (sun, moon, tower…) are also tarot ids but other cards.
 */
export function collectedTarotCards(readings: SavedReading[]): Set<string> {
  const ids = new Set<string>();
  for (const reading of readings) {
    if (!isSpreadId(reading.spread)) continue;
    if (SPREADS[reading.spread].deckId !== "tarot") continue;
    for (const card of reading.cards) ids.add(card.card_id);
  }
  return ids;
}
