import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { streamFromApi } from "@/lib/api/stream";
import type { ReadingStore } from "@/lib/history/types";
import { findReader } from "@/lib/tarot/readers";

vi.mock("@/lib/api/stream", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/stream")>()),
  streamFromApi: vi.fn<typeof streamFromApi>(async (_p, _b, onText) => {
    onText("解讀完成");
    return "解讀完成";
  }),
  fetchSuggestions: vi.fn(async () => ({ suggestions: [], generated: false })),
}));

import { ReaderSection } from "./reader-section";

const READING = {
  reader: "fool" as const,
  spread: "daily" as const,
  question: "今天要注意什麼？",
  cards: [{ card_id: "sun", reversed: false }],
};

function fakeStore(): ReadingStore {
  return {
    kind: "cloud",
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(async () => {}),
    remove: vi.fn(),
  };
}

describe("ReaderSection", () => {
  it("US-14 AC5: a reading that finishes before the record is created is still saved", async () => {
    const store = fakeStore();
    const props = {
      reader: findReader("fool"),
      reading: READING,
      store,
      autoStart: true,
    };
    const { rerender } = render(<ReaderSection {...props} recordId={null} />);

    expect(
      await screen.findByText("解讀完成", {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(store.update).not.toHaveBeenCalled();

    rerender(<ReaderSection {...props} recordId="r1" />);

    await waitFor(() =>
      expect(store.update).toHaveBeenCalledWith("r1", {
        interpretation: "解讀完成",
      }),
    );
    expect(store.update).toHaveBeenCalledOnce();
  });
});
