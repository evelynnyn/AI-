import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getDeck } from "@/lib/tarot/decks";
import { SPREADS } from "@/lib/tarot/spreads";

import { useReadingRitual } from "./use-reading-ritual";

const spread = SPREADS.three;
const deck = getDeck(spread.deckId);

function drawAll() {
  const hook = renderHook(() => useReadingRitual(spread, deck));
  act(() => hook.result.current.startShuffle());
  act(() => hook.result.current.finishShuffle());
  for (const index of [5, 9, 1])
    act(() => void hook.result.current.pick(index));
  return hook;
}

describe("useReadingRitual", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("US-03 AC2 / US-04 AC1: shuffling ends with the whole deck in the fan", () => {
    const { result } = renderHook(() => useReadingRitual(spread, deck));

    act(() => result.current.startShuffle());
    expect(result.current.phase).toBe("shuffle");
    act(() => result.current.finishShuffle());

    expect(result.current.phase).toBe("pick");
    expect(result.current.pileSize).toBe(78);
  });

  it("US-25 AC1: the daily card is drawn from the 22 major arcana only", () => {
    const daily = SPREADS.daily;
    const majors = new Set(
      getDeck("tarot")
        .cards.filter((c) => "arcana" in c && c.arcana === "major")
        .map((c) => c.id),
    );
    for (let index = 0; index < 22; index++) {
      const { result } = renderHook(() =>
        useReadingRitual(daily, getDeck(daily.deckId)),
      );
      act(() => result.current.finishShuffle());
      expect(result.current.pileSize).toBe(22);
      let drawn: ReturnType<typeof result.current.pick> = null;
      act(() => {
        drawn = result.current.pick(index);
      });
      expect(majors.has(drawn!.complete![0].card_id)).toBe(true);
    }
  });

  it("US-04 AC2 / US-13 AC2: picking fills positions in order; the last pick returns every card", () => {
    const { result } = renderHook(() => useReadingRitual(spread, deck));
    act(() => result.current.finishShuffle());

    let first: ReturnType<typeof result.current.pick> = null;
    act(() => {
      first = result.current.pick(5);
    });
    expect(first).toEqual({ slot: 0, complete: null });

    act(() => void result.current.pick(9));
    let last: ReturnType<typeof result.current.pick> = null;
    act(() => {
      last = result.current.pick(1);
    });
    expect(last!.slot).toBe(2);
    expect(last!.complete!.map((c) => c.position)).toEqual([
      "past",
      "present",
      "future",
    ]);
    expect(result.current.drawn).toEqual(last!.complete);
  });

  it("US-04 AC3 / AC5: a full spread or an already drawn card draws nothing", () => {
    const { result } = drawAll();

    let extra: ReturnType<typeof result.current.pick> = {
      slot: 0,
      complete: null,
    };
    act(() => {
      extra = result.current.pick(20);
    });
    expect(extra).toBeNull();
    expect(result.current.picked).toEqual([5, 9, 1]);
  });

  it("US-05 AC4: cards can be flipped only after every card has landed", () => {
    const { result } = drawAll();

    act(() => result.current.place(0));
    act(() => result.current.place(1));
    act(() => vi.advanceTimersByTime(1_000));
    expect(result.current.phase).toBe("pick");

    act(() => result.current.place(2));
    act(() => vi.advanceTimersByTime(350));
    expect(result.current.phase).toBe("reveal");
  });

  it("US-05 AC1 / AC3: 全部翻開 turns every card, then the result appears", () => {
    const { result } = drawAll();
    [0, 1, 2].forEach((slot) => act(() => result.current.place(slot)));
    act(() => vi.advanceTimersByTime(350));

    act(() => result.current.flipAll());
    act(() => vi.advanceTimersByTime(500));
    expect(result.current.allFlipped).toBe(true);
    expect(result.current.showResult).toBe(false);

    act(() => vi.advanceTimersByTime(900));
    expect(result.current.showResult).toBe(true);
  });

  it("US-05 AC1: 再占一次 starts over from the question with nothing drawn", () => {
    const { result } = drawAll();

    act(() => result.current.restart());

    expect(result.current).toMatchObject({
      phase: "question",
      picked: [],
      drawn: [],
      placed: [false, false, false],
      flipped: [false, false, false],
      showResult: false,
    });
  });
});
