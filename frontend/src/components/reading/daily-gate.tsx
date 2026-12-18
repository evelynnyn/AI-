"use client";

import { useEffect, useState, type ReactNode } from "react";

import { PillLink } from "@/components/common/pill-button";
import { useReadingStore } from "@/hooks/use-reading-store";
import type { ReadingStore, SavedReading } from "@/lib/history/types";
import { findTodaysDaily } from "@/lib/tarot/daily";
import { findReader } from "@/lib/tarot/readers";
import { toAiRequest } from "@/lib/tarot/reading";
import { SPREADS } from "@/lib/tarot/spreads";

import { ReaderSection } from "./reader-section";
import { ReadingFlow } from "./reading-flow";
import { ReadingResult } from "./reading-result";

type State =
  | { kind: "checking" }
  | { kind: "draw" }
  | { kind: "drawn"; reading: SavedReading };

/**
 * One daily card per day (US-25): if today's card (Taiwan time) is already drawn, show
 * it again with its guidance instead of the draw. If the history cannot be read, the
 * draw is shown, so the feature never gets stuck.
 */
export function DailyGate({
  store,
  now,
  children,
}: {
  store: ReadingStore | null;
  /** For tests: the current time. */
  now?: Date;
  children: ReactNode;
}) {
  const [state, setState] = useState<State>({ kind: "checking" });

  useEffect(() => {
    if (!store) return;
    let live = true;
    store
      .list()
      .then((list) => {
        const reading = findTodaysDaily(list, now);
        if (live)
          setState(reading ? { kind: "drawn", reading } : { kind: "draw" });
      })
      .catch(() => live && setState({ kind: "draw" }));
    return () => {
      live = false;
    };
    // `now` is fixed for a visit; checking once per store is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  if (state.kind === "checking") {
    return (
      <p className="text-muted-foreground mt-16 text-center text-sm">讀取中…</p>
    );
  }
  if (state.kind === "draw") return <>{children}</>;
  return <TodaysCard reading={state.reading} store={store} />;
}

function TodaysCard({
  reading,
  store,
}: {
  reading: SavedReading;
  store: ReadingStore | null;
}) {
  const spread = SPREADS.daily;
  return (
    <div className="pt-6">
      <header className="mb-6 text-center">
        <p className="font-display text-champagne text-xs tracking-[0.35em] uppercase">
          {spread.nameEn}
        </p>
        <h1 className="font-serif-tc text-cream title-glow mt-1 text-2xl font-bold tracking-[0.08em]">
          今天的牌已經抽好了
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          每天只抽一張。台灣時間午夜過後，可以再抽新的一張。
        </p>
      </header>
      <ReadingResult
        spread={spread}
        question={reading.question}
        cards={reading.cards}
        createdAt={reading.created_at}
        showHeader={false}
        extra={
          <ReaderSection
            reader={findReader(reading.reader)}
            reading={toAiRequest(reading)}
            recordId={reading.id}
            store={store}
            initialAiReading={reading.interpretation}
            initialFollowUps={reading.follow_ups}
            initialSuggestions={reading.suggestions}
          />
        }
      />
      <div className="mt-8 flex justify-center">
        <PillLink href="/readings" variant="ghost">
          查看紀錄
        </PillLink>
      </div>
    </div>
  );
}

/** The daily card page: today's card if drawn, otherwise the draw. */
export function DailyReading() {
  const store = useReadingStore();
  return (
    <DailyGate store={store}>
      <ReadingFlow spreadId="daily" />
    </DailyGate>
  );
}
