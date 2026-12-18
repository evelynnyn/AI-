import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderShareImage } from "@/lib/share/share-card";
import { SPREADS } from "@/lib/tarot/spreads";

vi.mock("@/lib/share/share-card", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/share/share-card")>()),
  renderShareImage: vi.fn(async () => new Blob(["png"], { type: "image/png" })),
}));

import { ReadingResult } from "./reading-result";

const QUESTION = "我跟小明還有機會復合嗎？";

describe("ShareCardButton", () => {
  it("US-26 AC2: the share image is made without the user's question", async () => {
    URL.createObjectURL = vi.fn(() => "blob:preview");
    URL.revokeObjectURL = vi.fn();
    render(
      <ReadingResult
        spread={SPREADS.three}
        question={QUESTION}
        cards={[
          { position: "past", card_id: "fool", reversed: false },
          { position: "present", card_id: "lovers", reversed: true },
          { position: "future", card_id: "sun", reversed: false },
        ]}
        createdAt="2026-12-17T04:00:00Z"
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "存成圖卡" }));

    expect(
      await screen.findByRole("img", { name: "分享圖卡預覽" }),
    ).toHaveAttribute("src", "blob:preview");
    const [model] = vi.mocked(renderShareImage).mock.calls[0];
    const text = JSON.stringify(model);
    expect(text).toContain("戀人");
    expect(text).not.toContain(QUESTION);
    expect(text).not.toContain("小明");
    expect(screen.getByRole("button", { name: "分享" })).toBeInTheDocument();
  });
});
