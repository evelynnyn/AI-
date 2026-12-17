import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ReadingStore } from "@/lib/history/types";

import { useSaveReading } from "./use-save-reading";

const DATA = {
  question: "今天要注意什麼？",
  spread: "daily" as const,
  reader: "fool" as const,
  cards: [{ position: "today", card_id: "sun", reversed: false }],
};

function fakeStore(create: ReadingStore["create"]): ReadingStore {
  return {
    kind: "cloud",
    list: vi.fn(),
    create,
    update: vi.fn(),
    remove: vi.fn(),
  };
}

describe("useSaveReading", () => {
  it("US-13 AC12: cards drawn before the session check are saved once it finishes", async () => {
    const create = vi.fn(async () => ({ id: "r1" }) as never);
    const { result, rerender } = renderHook(
      ({ store }) => useSaveReading(store),
      { initialProps: { store: null as ReadingStore | null } },
    );

    act(() => result.current.save(DATA));
    expect(create).not.toHaveBeenCalled();

    rerender({ store: fakeStore(create) });

    await waitFor(() => expect(result.current.recordId).toBe("r1"));
    expect(create).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledWith(DATA);
  });

  it("US-13 AC12: a failed save is reported instead of silently dropped", async () => {
    const store = fakeStore(vi.fn(async () => Promise.reject(new Error("x"))));
    const { result } = renderHook(() => useSaveReading(store));

    act(() => result.current.save(DATA));

    await waitFor(() => expect(result.current.saveFailed).toBe(true));
    expect(result.current.recordId).toBeNull();
  });

  it("US-13 AC13: a save still running when 再占一次 is pressed is not linked to the new reading", async () => {
    let finish: (v: { id: string }) => void = () => {};
    const create = vi.fn(
      () => new Promise<{ id: string }>((resolve) => (finish = resolve)),
    ) as unknown as ReadingStore["create"];
    const { result } = renderHook(() => useSaveReading(fakeStore(create)));

    act(() => result.current.save(DATA));
    act(() => result.current.reset());
    await act(async () => finish({ id: "old" }));

    expect(result.current.recordId).toBeNull();
    expect(result.current.saveFailed).toBe(false);
  });
});
