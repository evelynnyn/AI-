"use client";

import { useEffect, useMemo, useState } from "react";

import type { DrawnCard } from "@/lib/api/client";
import type { Deck } from "@/lib/tarot/decks";
import { drawnCards } from "@/lib/tarot/reading";
import { shuffleDeck, type PileCard } from "@/lib/tarot/shuffle";
import type { Spread } from "@/lib/tarot/spreads";

export type Phase = "question" | "shuffle" | "pick" | "reveal";

/** Pause after the last card lands before cards can be flipped. */
const TO_REVEAL_MS = 350;
/** Pause after the last flip before the result appears. */
const TO_RESULT_MS = 900;
/** Delay between cards when 全部翻開 is pressed. */
const FLIP_ALL_STEP_MS = 250;

/**
 * The reading ritual as state, without any screen: question → shuffle → pick
 * (cards land on the spread) → flip → result (US-03..US-06). Split out of
 * ReadingFlow so new steps (US-25, US-27) can be added and tested here (R1).
 */
export function useReadingRitual(spread: Spread, deck: Deck) {
  const need = spread.positions.length;
  const empty = () => Array<boolean>(need).fill(false);

  const [phase, setPhase] = useState<Phase>("question");
  const [pile, setPile] = useState<PileCard[]>([]);
  /** Index in the shuffled pile for each spread position, in order. */
  const [picked, setPicked] = useState<number[]>([]);
  const [placed, setPlaced] = useState<boolean[]>(empty);
  const [flipped, setFlipped] = useState<boolean[]>(empty);
  const [showResult, setShowResult] = useState(false);

  const pickedSet = useMemo(() => new Set(picked), [picked]);
  const drawn = drawnCards(spread, pile, picked);
  const full = picked.length >= need;
  const allPlaced = placed.every(Boolean);
  const allFlipped = flipped.every(Boolean);

  useEffect(() => {
    if (phase !== "pick" || !allPlaced) return;
    const t = setTimeout(() => setPhase("reveal"), TO_REVEAL_MS);
    return () => clearTimeout(t);
  }, [phase, allPlaced]);

  useEffect(() => {
    if (phase !== "reveal" || !allFlipped) return;
    const t = setTimeout(() => setShowResult(true), TO_RESULT_MS);
    return () => clearTimeout(t);
  }, [phase, allFlipped]);

  const startShuffle = () => setPhase("shuffle");

  const finishShuffle = () => {
    const cards = spread.majorOnly
      ? deck.cards.filter((c) => "arcana" in c && c.arcana === "major")
      : deck.cards;
    setPile(shuffleDeck(cards, deck.supportsReversed));
    setPhase("pick");
  };

  /**
   * Takes card `index` from the fan for the next position. Returns that position,
   * plus every drawn card once the spread is full; null when it cannot be drawn.
   */
  const pick = (
    index: number,
  ): { slot: number; complete: DrawnCard[] | null } | null => {
    if (full || pickedSet.has(index)) return null;
    const next = [...picked, index];
    setPicked(next);
    return {
      slot: picked.length,
      complete: next.length === need ? drawnCards(spread, pile, next) : null,
    };
  };

  const place = (slot: number) =>
    setPlaced((p) => p.map((v, i) => v || i === slot));

  const flip = (slot: number) =>
    setFlipped((f) => f.map((v, i) => v || i === slot));

  const flipAll = () =>
    spread.positions.forEach((_, i) =>
      setTimeout(() => flip(i), i * FLIP_ALL_STEP_MS),
    );

  const restart = () => {
    setPhase("question");
    setPile([]);
    setPicked([]);
    setPlaced(empty());
    setFlipped(empty());
    setShowResult(false);
  };

  return {
    phase,
    need,
    pileSize: pile.length,
    picked,
    pickedSet,
    drawn,
    full,
    placed,
    flipped,
    allFlipped,
    showResult,
    startShuffle,
    finishShuffle,
    pick,
    place,
    flip,
    flipAll,
    restart,
  };
}
