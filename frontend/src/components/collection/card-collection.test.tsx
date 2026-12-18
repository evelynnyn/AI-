import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ReadingStore, SavedReading } from "@/lib/history/types";

import { CardCollection } from "./card-collection";

const READING: SavedReading = {
  id: "7d0f5c0e-0000-4000-8000-000000000003",
  created_at: "2026-12-17T02:00:00Z",
  question: "這個月的工作運勢如何？",
  spread: "three",
  reader: "fool",
  cards: [
    { position: "past", card_id: "fool", reversed: false },
    { position: "present", card_id: "tower", reversed: true },
    { position: "future", card_id: "ace-of-cups", reversed: false },
  ],
  interpretation: null,
  suggestions: [],
  follow_ups: [],
};

function store(
  kind: ReadingStore["kind"],
  list: ReadingStore["list"],
): ReadingStore {
  return { kind, list, create: vi.fn(), update: vi.fn(), remove: vi.fn() };
}

describe("CardCollection", () => {
  it("US-28 AC1: cards from the history show as collected", async () => {
    render(<CardCollection store={store("cloud", async () => [READING])} />);

    expect(await screen.findByText("已收集 3 / 78 張")).toBeInTheDocument();
    for (const name of ["愚者", "高塔", "聖杯王牌"]) {
      const item = screen.getByRole("listitem", { name: `${name}：已收集` });
      expect(within(item).getByTestId("card-face")).toBeInTheDocument();
    }
  });

  it("US-28 AC2: cards not drawn yet show only a card-back silhouette", async () => {
    render(<CardCollection store={store("cloud", async () => [READING])} />);

    const locked = await screen.findAllByRole("listitem", { name: "尚未收集" });
    expect(locked).toHaveLength(75);
    expect(within(locked[0]).queryByTestId("card-face")).toBeNull();
    expect(locked[0].querySelector("use")).toHaveAttribute(
      "href",
      "#card-back",
    );
  });

  it("US-28 AC4: a guest's collection comes from this browser, with a sign-in hint", async () => {
    render(<CardCollection store={store("local", async () => [READING])} />);

    expect(
      await screen.findByText(/依這台裝置瀏覽器裡的紀錄計算/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "登入" })).toHaveAttribute(
      "href",
      "/login?next=%2Fcollection",
    );
    expect(screen.getByText("已收集 3 / 78 張")).toBeInTheDocument();
  });

  it("US-28 AC5: a failed read shows an error instead of 78 locked cards", async () => {
    render(
      <CardCollection
        store={store("cloud", async () => {
          throw new Error("連線中斷");
        })}
      />,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "無法讀取占卜紀錄，收藏暫時無法顯示：連線中斷",
    );
    expect(
      screen.queryAllByRole("listitem", { name: "尚未收集" }),
    ).toHaveLength(0);
    expect(screen.queryByText(/已收集/)).toBeNull();
  });
});
