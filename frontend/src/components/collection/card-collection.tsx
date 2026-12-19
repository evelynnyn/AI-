"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { CardBack } from "@/components/card/card-back";
import { CardFace } from "@/components/card/card-face";
import type { ReadingStore } from "@/lib/history/types";
import { collectedTarotCards } from "@/lib/tarot/collection";
import { tarotDeck } from "@/lib/tarot/decks";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; collected: Set<string> };

/**
 * The 78 tarot cards: drawn ones show their face, the rest a card-back silhouette
 * (US-28). Counted from the same history as the readings page.
 */
export function CardCollection({ store }: { store: ReadingStore | null }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    if (!store) return;
    let live = true;
    store
      .list()
      .then((list) => {
        if (live)
          setState({ kind: "ready", collected: collectedTarotCards(list) });
      })
      .catch((e: unknown) => {
        if (live)
          setState({
            kind: "error",
            message: e instanceof Error ? e.message : "無法讀取占卜紀錄",
          });
      });
    return () => {
      live = false;
    };
  }, [store]);

  const total = tarotDeck.cards.length;

  return (
    <div className="mx-auto max-w-3xl pt-8">
      <h1 className="font-serif-tc text-cream title-glow text-center text-3xl font-bold tracking-[0.15em]">
        我的收藏
      </h1>
      {store?.kind === "local" && (
        <p className="text-muted-foreground mt-2 text-center text-sm">
          依這台裝置瀏覽器裡的紀錄計算。
          <Link
            href="/login?next=%2Fcollection"
            className="text-champagne ml-1 underline-offset-4 hover:underline"
          >
            登入
          </Link>
          後，新的占卜會保存到你的帳號，換裝置也能繼續收集。
        </p>
      )}

      {state.kind === "loading" && (
        <p className="text-muted-foreground mt-16 text-center text-sm">
          讀取中…
        </p>
      )}

      {/* A failed read is not shown as "nothing collected" (US-28 AC5). */}
      {state.kind === "error" && (
        <p role="alert" className="text-destructive mt-16 text-center text-sm">
          無法讀取占卜紀錄，收藏暫時無法顯示：{state.message}
        </p>
      )}

      {state.kind === "ready" && (
        <>
          <p className="text-champagne mt-6 text-center text-sm tracking-[0.15em]">
            已收集 {state.collected.size} / {total} 張
          </p>
          {state.collected.size === 0 && (
            <p className="text-muted-foreground mt-2 text-center text-sm">
              抽到的塔羅牌會出現在這裡。
              <Link
                href="/"
                className="text-champagne ml-1 underline-offset-4 hover:underline"
              >
                去抽第一張牌
              </Link>
            </p>
          )}
          <ul className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-6 sm:gap-3 md:grid-cols-8">
            {tarotDeck.cards.map((card) =>
              state.collected.has(card.id) ? (
                <li key={card.id} aria-label={`${card.nameZh}：已收集`}>
                  <CardFace card={card} face={tarotDeck.getFaceInfo(card)} />
                </li>
              ) : (
                <li
                  key={card.id}
                  aria-label="尚未收集"
                  className="opacity-35 grayscale"
                >
                  <CardBack className="w-full" />
                </li>
              ),
            )}
          </ul>
        </>
      )}
    </div>
  );
}
