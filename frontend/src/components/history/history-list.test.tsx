import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ReadingStore, SavedReading } from "@/lib/history/types";

vi.mock("@/lib/api/stream", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/stream")>()),
  streamFromApi: vi.fn(
    async (_p: string, _b: unknown, onText: (t: string) => void) => {
      onText("補上的解讀");
      return "補上的解讀";
    },
  ),
  fetchSuggestions: vi.fn(async () => ({ suggestions: [], generated: false })),
}));

import { HistoryList } from "./history-list";

const READING: SavedReading = {
  id: "7d0f5c0e-0000-4000-8000-000000000001",
  created_at: "2026-11-20T08:00:00Z",
  question: "這個月的工作運勢如何？",
  spread: "daily",
  reader: "fool",
  cards: [{ position: "today", card_id: "sun", reversed: false }],
  interpretation: null,
  suggestions: [],
  follow_ups: [],
};

function fakeStore(): ReadingStore {
  return {
    kind: "cloud",
    list: vi.fn(async () => [READING]),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(async () => {}),
  };
}

async function openReading() {
  await userEvent.click(
    await screen.findByRole("button", { name: /這個月的工作運勢如何？/ }),
  );
}

describe("HistoryList", () => {
  afterEach(() => vi.restoreAllMocks());

  it("US-30 AC1: confirming the dialog deletes the reading", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const store = fakeStore();
    render(<HistoryList store={store} />);

    await openReading();
    await userEvent.click(screen.getByRole("button", { name: "刪除這筆紀錄" }));

    expect(window.confirm).toHaveBeenCalledWith("確認要刪除這筆占卜紀錄嗎？");
    expect(store.remove).toHaveBeenCalledWith(READING.id);
    expect(
      await screen.findByText("還沒有占卜紀錄，先來抽第一次牌吧！"),
    ).toBeInTheDocument();
  });

  it("US-30 AC2: cancelling the dialog keeps the reading and calls nothing", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const store = fakeStore();
    render(<HistoryList store={store} />);

    await openReading();
    await userEvent.click(screen.getByRole("button", { name: "刪除這筆紀錄" }));

    expect(store.remove).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: /這個月的工作運勢如何？/ }),
    ).toBeInTheDocument();
  });

  it("US-13 AC7: readings with an unknown spread are skipped and the empty state shows", async () => {
    const store = fakeStore();
    vi.mocked(store.list).mockResolvedValue([
      { ...READING, spread: "old-spread" as SavedReading["spread"] },
    ]);
    render(<HistoryList store={store} />);

    expect(
      await screen.findByText("還沒有占卜紀錄，先來抽第一次牌吧！"),
    ).toBeInTheDocument();
  });

  it("US-14 AC6: a Lenormand reading lists the Lenormand card name", async () => {
    const store = fakeStore();
    vi.mocked(store.list).mockResolvedValue([
      {
        ...READING,
        spread: "lenormand-three",
        cards: [
          { position: "start", card_id: "tower", reversed: false },
          { position: "core", card_id: "moon", reversed: false },
          { position: "outcome", card_id: "sun", reversed: false },
        ],
      },
    ]);
    render(<HistoryList store={store} />);

    expect(await screen.findByText("塔")).toBeInTheDocument();
    expect(screen.queryByText("高塔")).toBeNull();
  });

  it("US-30 AC7: a failed delete keeps the list and says the delete failed", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const store = fakeStore();
    vi.mocked(store.remove).mockRejectedValue(new Error("連線中斷"));
    render(<HistoryList store={store} />);

    await openReading();
    await userEvent.click(screen.getByRole("button", { name: "刪除這筆紀錄" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "刪除失敗：連線中斷",
    );
    expect(
      screen.getByRole("button", { name: /這個月的工作運勢如何？/ }),
    ).toBeInTheDocument();
  });

  it("US-14 AC8: a reading made in history is still there after closing and reopening", async () => {
    const store = fakeStore();
    vi.mocked(store.update).mockResolvedValue();
    render(<HistoryList store={store} />);

    await openReading();
    await userEvent.click(
      await screen.findByRole("button", { name: "請愚者為我解讀" }),
    );
    expect(await screen.findByText("補上的解讀")).toBeInTheDocument();
    await waitFor(() =>
      expect(store.update).toHaveBeenCalledWith(READING.id, {
        interpretation: "補上的解讀",
      }),
    );

    const toggle = screen.getByRole("button", {
      name: /這個月的工作運勢如何？/,
    });
    await userEvent.click(toggle);
    // Wait until the closed item is really gone, so reopening starts fresh.
    await waitFor(() => expect(screen.queryByText("補上的解讀")).toBeNull(), {
      timeout: 3000,
    });
    await userEvent.click(toggle);

    expect(await screen.findByText("補上的解讀")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "請愚者為我解讀" })).toBeNull();
  });
});
