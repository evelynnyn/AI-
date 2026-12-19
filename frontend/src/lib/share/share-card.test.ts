import { afterEach, describe, expect, it, vi } from "vitest";

import { getDeck, type BaseCard, type ReadingItem } from "@/lib/tarot/decks";
import { SPREADS } from "@/lib/tarot/spreads";

import {
  buildShareCard,
  renderShareImage,
  shareOrDownload,
  type CanvasLike,
} from "./share-card";

/** A 2D context that records every call instead of drawing. */
function recordingContext() {
  const calls: { name: string; args: unknown[] }[] = [];
  const state: Record<string | symbol, unknown> = { font: "40px serif" };
  const ctx = new Proxy(state, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return (...args: unknown[]) => {
        calls.push({ name: String(prop), args });
        if (prop === "measureText")
          return { width: String(args[0]).length * 40 };
        if (prop === "createLinearGradient") return { addColorStop() {} };
        return undefined;
      };
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  const texts = () =>
    calls.filter((c) => c.name === "fillText").map((c) => String(c.args[0]));
  return { ctx, calls, texts };
}

function fakeCanvas(ctx: CanvasRenderingContext2D) {
  const canvas: CanvasLike = {
    width: 0,
    height: 0,
    getContext: () => ctx,
    toBlob: (cb) => cb(new Blob(["png"], { type: "image/png" })),
  };
  return canvas;
}

const tarot = getDeck("tarot");
const items = (ids: [string, boolean][]): ReadingItem<BaseCard>[] =>
  ids.map(([id, reversed], i) => ({
    card: tarot.cards.find((c) => c.id === id)!,
    orientation: reversed ? "reversed" : "upright",
    position: SPREADS.three.positions[i],
  }));

const THREE = items([
  ["fool", false],
  ["tower", true],
  ["ace-of-cups", false],
]);

function model() {
  return buildShareCard({
    spread: SPREADS.three,
    deck: tarot,
    items: THREE,
    summary: tarot.summarize(THREE),
    createdAt: "2026-12-17T04:00:00Z",
  });
}

describe("share card", () => {
  afterEach(() => vi.restoreAllMocks());

  it("US-26 AC1: a 1080×1920 image with each card's face, name, orientation and one sentence", async () => {
    const { ctx, texts } = recordingContext();
    const canvas = fakeCanvas(ctx);

    const blob = await renderShareImage(model(), () => canvas);

    expect([canvas.width, canvas.height]).toEqual([1080, 1920]);
    expect(blob.type).toBe("image/png");
    const drawn = texts();
    for (const name of ["愚者", "高塔", "聖杯王牌"])
      expect(drawn).toContain(name);
    expect(drawn).toContain("過去 · 正位");
    expect(drawn).toContain("現在 · 逆位");
    expect(drawn.join("")).toContain(model().line);
    expect(model().line).toMatch(/最後一張「聖杯王牌」/);
  });

  it("US-26 AC3: cards are drawn as text faces, with no picture to fail to load", async () => {
    const { ctx, calls, texts } = recordingContext();

    await renderShareImage(model(), () => fakeCanvas(ctx));

    expect(calls.some((c) => c.name === "drawImage")).toBe(false);
    expect(texts()).toEqual(expect.arrayContaining(["0", "XVI", "A"]));
  });

  it("US-26 AC4: phones open the system share sheet with the image", async () => {
    const share = vi.fn(async () => {});
    const canShare = vi.fn(() => true);

    const result = await shareOrDownload(new Blob(["png"]), "card.png", {
      share,
      canShare,
    });

    expect(result).toBe("shared");
    const [data] = share.mock.calls[0] as unknown as [ShareData];
    expect(data.files?.[0].name).toBe("card.png");
    expect(data.files?.[0].type).toBe("image/png");
  });

  it("US-26 AC4: without file sharing the image is downloaded instead", async () => {
    URL.createObjectURL = vi.fn(() => "blob:card");
    URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toBe("card.png");
        expect(this.href).toBe("blob:card");
      });

    const result = await shareOrDownload(new Blob(["png"]), "card.png", {
      share: vi.fn(),
      canShare: () => false,
    });

    expect(result).toBe("downloaded");
    expect(click).toHaveBeenCalledOnce();
  });
});
