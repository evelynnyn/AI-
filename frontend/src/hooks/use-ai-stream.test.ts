import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { StreamError, type streamFromApi } from "@/lib/api/stream";

import { useAiStream } from "./use-ai-stream";

type Stream = typeof streamFromApi;
const BODY = {
  reader: "fool" as const,
  spread: "daily" as const,
  question: "今天要注意什麼？",
  cards: [{ card_id: "sun", reversed: false }],
};

describe("useAiStream", () => {
  it("US-08 AC1: streams pieces into the text and returns the whole reply", async () => {
    const stream = vi.fn<Stream>(async (_p, _b, onText) => {
      onText("你好");
      onText("，我看到了");
      return "你好，我看到了";
    });
    const { result } = renderHook(() => useAiStream(stream));

    let full: string | null = null;
    await act(async () => {
      full = await result.current.run("/api/v1/ai/reading", BODY);
    });

    expect(full).toBe("你好，我看到了");
    expect(result.current.status).toBe("done");
    expect(result.current.text).toBe("你好，我看到了");
  });

  it("US-12 AC1: a failure keeps the text so far and returns null", async () => {
    const stream = vi.fn<Stream>(async (_p, _b, onText) => {
      onText("第一張牌");
      throw new StreamError("與解讀師的連線中斷了，請再試一次。");
    });
    const { result } = renderHook(() => useAiStream(stream));

    let full: string | null = "unset";
    await act(async () => {
      full = await result.current.run("/api/v1/ai/reading", BODY);
    });

    expect(full).toBeNull();
    expect(result.current).toMatchObject({
      status: "error",
      text: "第一張牌",
      error: "與解讀師的連線中斷了，請再試一次。",
      crisis: false,
      busy: false,
    });
  });

  it("SEC-01 AC4: a crisis reply is marked so no retry is offered", async () => {
    const stream = vi.fn<Stream>(async () => {
      throw new StreamError("謝謝你願意說出心裡的感受。", true);
    });
    const { result } = renderHook(() => useAiStream(stream));

    await act(async () => {
      await result.current.run("/api/v1/ai/follow-up", {
        ...BODY,
        ai_reading: "解讀",
        history: [],
        follow_up: "我想死",
      });
    });

    expect(result.current.crisis).toBe(true);
    expect(result.current.status).toBe("error");
  });
});
