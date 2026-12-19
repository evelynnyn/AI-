import { describe, expect, it, vi } from "vitest";

import { trackReading, trackVisit } from "./analytics";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  };
}

describe("analytics", () => {
  it("US-24 AC1: a visit is counted once per browser per Taiwan day", async () => {
    const storage = memoryStorage();
    const post = vi.fn(async () => {});

    await trackVisit(new Date("2026-12-17T01:00:00Z"), () => storage, post);
    await trackVisit(new Date("2026-12-17T10:00:00Z"), () => storage, post);
    await trackVisit(new Date("2026-12-17T16:30:00Z"), () => storage, post); // 18th in Taiwan

    expect(post).toHaveBeenCalledTimes(2);
    const ids = post.mock.calls.map(
      (c) => (c as unknown as [{ visitor_id: string }])[0].visitor_id,
    );
    expect(ids[0]).toBe(ids[1]);
  });

  it("US-24 AC2 / AC3: a finished reading sends only the browser id, the event and the spread", async () => {
    const post = vi.fn(async () => {});
    const storage = memoryStorage();

    await trackReading("three", () => storage, post);

    const [event] = post.mock.calls[0] as unknown as [Record<string, string>];
    expect(Object.keys(event).sort()).toEqual([
      "event",
      "spread",
      "visitor_id",
    ]);
    expect(event).toMatchObject({
      event: "reading_completed",
      spread: "three",
    });
    expect(event.visitor_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("US-24 AC4: a blocked request or disabled storage never throws", async () => {
    const blocked = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const noStorage = () => {
      throw new DOMException("denied", "SecurityError");
    };

    await expect(
      trackReading("daily", () => memoryStorage(), blocked),
    ).resolves.toBeUndefined();
    await expect(
      trackVisit(new Date(), noStorage, vi.fn()),
    ).resolves.toBeUndefined();
  });
});
