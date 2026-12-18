import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { StreamError, type streamFromApi } from "@/lib/api/stream";
import { findReader } from "@/lib/tarot/readers";

import { PracticeStep } from "./practice-step";

const REQUEST = {
  reader: "fool" as const,
  spread: "three" as const,
  question: "這個月的工作運勢如何？",
  cards: [
    { card_id: "fool", reversed: false },
    { card_id: "tower", reversed: true },
    { card_id: "sun", reversed: false },
  ],
};

function setup(stream: typeof streamFromApi) {
  const onDone = vi.fn();
  render(
    <PracticeStep
      reader={findReader("fool")}
      request={REQUEST}
      onDone={onDone}
      stream={stream}
    />,
  );
  return { onDone };
}

describe("PracticeStep", () => {
  it("US-27 AC1: after the cards are flipped, the learner is asked for their own reading first", () => {
    setup(vi.fn());

    expect(
      screen.getByRole("region", { name: "練習模式" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("我的解讀")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "送出我的解讀" }),
    ).toBeInTheDocument();
  });

  it("US-27 AC2: the reader's feedback on what was sent comes before the full reading", async () => {
    const stream = vi.fn<typeof streamFromApi>(async (_path, _body, onText) => {
      onText("你把愚者解成新的開始，抓得很準。");
      return "你把愚者解成新的開始，抓得很準。";
    });
    const { onDone } = setup(stream);

    await userEvent.type(
      screen.getByLabelText("我的解讀"),
      "  愚者代表新的開始  ",
    );
    await userEvent.click(screen.getByRole("button", { name: "送出我的解讀" }));

    expect(
      await screen.findByText("你把愚者解成新的開始，抓得很準。"),
    ).toBeInTheDocument();
    expect(stream).toHaveBeenCalledWith(
      "/api/v1/ai/practice",
      { ...REQUEST, user_reading: "愚者代表新的開始" },
      expect.any(Function),
      expect.anything(),
    );
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("US-27 AC3: a blank reading asks for one and calls nothing", async () => {
    const stream = vi.fn<typeof streamFromApi>();
    const { onDone } = setup(stream);

    await userEvent.type(screen.getByLabelText("我的解讀"), "   ");
    await userEvent.click(screen.getByRole("button", { name: "送出我的解讀" }));

    expect(screen.getByRole("alert")).toHaveTextContent("請先寫下你的解讀");
    expect(stream).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("US-27 AC4: self-harm signs show the helplines, with no retry and no reading", async () => {
    const stream = vi.fn<typeof streamFromApi>(async () => {
      throw new StreamError("謝謝你願意說出心裡的感受。", true);
    });
    const { onDone } = setup(stream);

    await userEvent.type(screen.getByLabelText("我的解讀"), "活著好累");
    await userEvent.click(screen.getByRole("button", { name: "送出我的解讀" }));

    expect(
      await screen.findByText("謝謝你願意說出心裡的感受。"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /1925/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "再試一次" })).toBeNull();
    expect(onDone).not.toHaveBeenCalled();
  });
});
