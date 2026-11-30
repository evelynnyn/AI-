import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ReadingStore, SavedReading } from "@/lib/history/types";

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
});
