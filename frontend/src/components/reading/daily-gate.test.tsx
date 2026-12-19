import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { streamFromApi } from "@/lib/api/stream";
import type { ReadingStore, SavedReading } from "@/lib/history/types";
import { tarotDeck } from "@/lib/tarot/decks";

vi.mock("@/lib/api/stream", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/stream")>()),
  streamFromApi: vi.fn(async () => "補上的指引"),
  fetchSuggestions: vi.fn(async () => ({ suggestions: [], generated: false })),
}));

import { DailyGate } from "./daily-gate";

const NOW = new Date("2026-12-17T04:00:00Z"); // 12:00 in Taiwan

const DAILY: SavedReading = {
  id: "7d0f5c0e-0000-4000-8000-000000000002",
  created_at: "2026-12-17T01:00:00Z",
  question: "今天我需要留意什麼？",
  spread: "daily",
  reader: "fool",
  cards: [{ position: "today", card_id: "sun", reversed: false }],
  interpretation: "今天適合把想法說出口。",
  suggestions: ["我該先找誰聊？"],
  follow_ups: [],
};

function storeWith(readings: SavedReading[]): ReadingStore {
  return {
    kind: "local",
    list: vi.fn(async () => readings),
    create: vi.fn(),
    update: vi.fn(async () => {}),
    remove: vi.fn(),
  };
}

const drawScreen = <p>抽牌畫面</p>;

describe("DailyGate", () => {
  it("US-25 AC2: today's card and guidance come back, with no way to draw again", async () => {
    render(
      <DailyGate store={storeWith([DAILY])} now={NOW}>
        {drawScreen}
      </DailyGate>,
    );

    expect(await screen.findByText("今天的牌已經抽好了")).toBeInTheDocument();
    expect(screen.getAllByText("太陽").length).toBeGreaterThan(0);
    expect(screen.getByText("今天適合把想法說出口。")).toBeInTheDocument();
    expect(screen.queryByText("抽牌畫面")).toBeNull();
    expect(screen.queryByRole("button", { name: "再占一次" })).toBeNull();
  });

  it("US-25 AC3: a card drawn on an earlier Taiwan day lets a new one be drawn", async () => {
    const yesterday = { ...DAILY, created_at: "2026-12-16T15:30:00Z" }; // 23:30 on the 16th
    render(
      <DailyGate store={storeWith([yesterday])} now={NOW}>
        {drawScreen}
      </DailyGate>,
    );

    expect(await screen.findByText("抽牌畫面")).toBeInTheDocument();
  });

  it("US-25 AC4: if the guidance failed, the card and meaning show with a way to ask again", async () => {
    render(
      <DailyGate
        store={storeWith([{ ...DAILY, interpretation: null }])}
        now={NOW}
      >
        {drawScreen}
      </DailyGate>,
    );

    expect(await screen.findByText("今天的牌已經抽好了")).toBeInTheDocument();
    const sun = tarotDeck.cards.find((c) => c.id === "sun")!;
    expect(screen.getByText(sun.uprightMeaning)).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "請愚者為我解讀" }),
    );
    expect(streamFromApi).toHaveBeenCalledWith(
      "/api/v1/ai/reading",
      expect.objectContaining({ spread: "daily" }),
      expect.any(Function),
      expect.anything(),
    );
  });
});
