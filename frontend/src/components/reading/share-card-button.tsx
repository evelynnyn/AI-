"use client";

import { useEffect, useState } from "react";

import { PillButton } from "@/components/common/pill-button";
import {
  downloadBlob,
  renderShareImage,
  shareOrDownload,
  type ShareCardModel,
} from "@/lib/share/share-card";

type State =
  | { kind: "idle" }
  | { kind: "making" }
  | { kind: "ready"; blob: Blob; url: string }
  | { kind: "error"; message: string };

/**
 * 存成圖卡 (US-26): makes a 9:16 image of the cards, previews it, then shares it
 * (phones) or downloads it. `makeModel` never gets the user's question (AC2).
 */
export function ShareCardButton({
  makeModel,
  filename,
}: {
  makeModel: () => ShareCardModel;
  filename: string;
}) {
  const [state, setState] = useState<State>({ kind: "idle" });

  useEffect(
    () => () => {
      if (state.kind === "ready") URL.revokeObjectURL(state.url);
    },
    [state],
  );

  const make = async () => {
    setState({ kind: "making" });
    try {
      const blob = await renderShareImage(makeModel());
      setState({ kind: "ready", blob, url: URL.createObjectURL(blob) });
    } catch (e) {
      setState({
        kind: "error",
        message: e instanceof Error ? e.message : "圖卡製作失敗",
      });
    }
  };

  return (
    <section
      aria-label="分享圖卡"
      className="mt-6 flex flex-col items-center gap-3 text-center"
    >
      {state.kind !== "ready" && (
        <PillButton
          variant="ghost"
          onClick={make}
          disabled={state.kind === "making"}
        >
          {state.kind === "making" ? "正在製作圖卡…" : "存成圖卡"}
        </PillButton>
      )}
      {state.kind === "error" && (
        <p role="alert" className="text-destructive text-sm">
          圖卡製作失敗：{state.message}，請再試一次。
        </p>
      )}
      {state.kind === "ready" && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local blob URL */}
          <img
            src={state.url}
            alt="分享圖卡預覽"
            className="border-champagne/40 w-40 rounded-xl border shadow-lg shadow-black/50"
          />
          <p className="text-muted-foreground text-xs">
            圖卡上不會出現你的問題。
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PillButton
              onClick={() => void shareOrDownload(state.blob, filename)}
            >
              分享
            </PillButton>
            <PillButton
              variant="ghost"
              onClick={() => downloadBlob(state.blob, filename)}
            >
              下載圖片
            </PillButton>
          </div>
        </>
      )}
    </section>
  );
}
