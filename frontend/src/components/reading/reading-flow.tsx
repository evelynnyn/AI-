"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { PillButton, PillLink } from "@/components/common/pill-button";
import { useReadingStore } from "@/hooks/use-reading-store";
import { useReadingRitual } from "@/hooks/use-reading-ritual";
import { useSaveReading } from "@/hooks/use-save-reading";
import { trackReading } from "@/lib/analytics";
import { rememberDaily } from "@/lib/tarot/daily";
import { findCard, getDeck } from "@/lib/tarot/decks";
import {
  DEFAULT_READER_ID,
  findReader,
  type ReaderId,
} from "@/lib/tarot/readers";
import { toAiRequest } from "@/lib/tarot/reading";
import { SPREADS, type SpreadId } from "@/lib/tarot/spreads";

import { CardFan, type FanOrigin } from "./card-fan";
import { FlyingCard, type Flight } from "./flying-card";
import { PracticeStep } from "./practice-step";
import { QuestionStep } from "./question-step";
import { ReaderSection } from "./reader-section";
import { ReadingResult } from "./reading-result";
import { ShuffleStep } from "./shuffle-step";
import { SpreadBoard, type SlotCard } from "./spread-board";

/**
 * The reading ritual on screen: question → shuffle → pick from the fan (cards fly to
 * the spread) → flip one by one → result (US-01..US-06). The steps live in
 * useReadingRitual; this component adds the screens, the flying cards and saving (US-13).
 */
export function ReadingFlow({ spreadId }: { spreadId: SpreadId }) {
  const spread = SPREADS[spreadId];
  const deck = getDeck(spread.deckId);
  const ritual = useReadingRitual(spread, deck);
  const { phase, need, picked, drawn } = ritual;
  const store = useReadingStore();
  const {
    save: saveReading,
    reset: resetSave,
    recordId,
    saveFailed,
  } = useSaveReading(store);

  const [question, setQuestion] = useState("");
  const [readerId, setReaderId] = useState<ReaderId>(DEFAULT_READER_ID);
  const [createdAt, setCreatedAt] = useState(() => new Date().toISOString());
  const [flights, setFlights] = useState<Flight[]>([]);
  /** Practice mode: the learner's own reading and feedback come before the result (US-27). */
  const [practice, setPractice] = useState(false);
  const [practiceDone, setPracticeDone] = useState(false);
  const showResult = ritual.showResult && (!practice || practiceDone);

  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const resultRef = useRef<HTMLDivElement>(null);
  const practiceRef = useRef<HTMLDivElement>(null);

  const slotCards: (SlotCard | null)[] = spread.positions.map((_, slot) => {
    const d = drawn[slot];
    const card = d && findCard(spread.deckId, d.card_id);
    return card
      ? { card, face: deck.getFaceInfo(card), reversed: d.reversed ?? false }
      : null;
  });

  const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  useEffect(() => {
    if (!ritual.showResult) return;
    const t = setTimeout(
      () =>
        (practiceRef.current ?? resultRef.current)?.scrollIntoView?.({
          behavior: "smooth",
          block: "start",
        }),
      100,
    );
    return () => clearTimeout(t);
  }, [ritual.showResult]);

  const handlePick = (index: number, from: FanOrigin) => {
    const result = ritual.pick(index);
    if (!result) return;
    const { slot, complete } = result;

    const target = slotRefs.current[slot]?.getBoundingClientRect();
    if (target) {
      setFlights((f) => [
        ...f,
        {
          key: `${index}-${slot}`,
          slot,
          from,
          to: { left: target.left, top: target.top, width: target.width },
        },
      ]);
    } else {
      ritual.place(slot);
    }

    if (complete) {
      const now = new Date().toISOString();
      setCreatedAt(now);
      // One daily card per device, signed in or not (US-25 AC5).
      if (spreadId === "daily")
        rememberDaily({
          question: question.trim(),
          reader: readerId,
          cards: complete,
          created_at: now,
        });
      void trackReading(spreadId); // usage numbers (US-24)
      saveReading({
        question: question.trim(),
        spread: spreadId,
        reader: readerId,
        cards: complete,
      });
    }
  };

  const handleLanded = (flight: Flight) => {
    setFlights((f) => f.filter((x) => x.key !== flight.key));
    ritual.place(flight.slot);
  };

  const restart = () => {
    ritual.restart();
    setQuestion("");
    setFlights([]);
    setPracticeDone(false);
    resetSave();
    scrollTop();
  };

  const reader = findReader(readerId);
  const aiRequest = toAiRequest({
    reader: readerId,
    spread: spreadId,
    question,
    cards: drawn,
  });

  return (
    <>
      <AnimatePresence mode="wait">
        {phase === "question" && (
          <QuestionStep
            key="question"
            spread={spread}
            question={question}
            onChange={setQuestion}
            readerId={readerId}
            onReaderChange={setReaderId}
            practice={practice}
            onPracticeChange={setPractice}
            onSubmit={() => {
              ritual.startShuffle();
              scrollTop();
            }}
          />
        )}

        {phase === "shuffle" && (
          <ShuffleStep
            key="shuffle"
            onDone={() => {
              ritual.finishShuffle();
              scrollTop();
            }}
          />
        )}

        {(phase === "pick" || phase === "reveal") && (
          <motion.section
            key="board"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center pt-6 text-center"
          >
            <p className="font-display text-champagne text-xs tracking-[0.35em] uppercase">
              {spread.nameEn}
            </p>
            <h1 className="font-serif-tc text-cream title-glow mt-1 text-xl font-bold tracking-[0.08em] sm:text-2xl">
              {question.trim()}
            </h1>
            <p className="text-muted-foreground mt-2 min-h-5 text-sm">
              {phase === "pick"
                ? picked.length < need
                  ? `憑直覺抽出第 ${picked.length + 1} 張牌：「${spread.positions[picked.length].label}」（${picked.length} / ${need}）`
                  : "牌已抽齊"
                : ritual.allFlipped
                  ? "牌已全部翻開"
                  : "輕觸牌卡，一張一張翻開"}
            </p>

            <div className="mt-6">
              <SpreadBoard
                positions={spread.positions}
                columns={spread.columns}
                deckHasReversed={deck.supportsReversed}
                cards={slotCards}
                placed={ritual.placed}
                flipped={ritual.flipped}
                canFlip={phase === "reveal"}
                onFlip={ritual.flip}
                slotRefs={slotRefs}
              />
            </div>

            <AnimatePresence>
              {phase === "pick" && (
                <motion.div
                  key="fan"
                  className="mt-4 w-full"
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 60, transition: { duration: 0.4 } }}
                >
                  <CardFan
                    count={ritual.pileSize}
                    picked={ritual.pickedSet}
                    disabled={ritual.full}
                    onPick={handlePick}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {phase === "reveal" && !ritual.allFlipped && need > 1 && (
              <PillButton
                variant="ghost"
                className="mt-8"
                onClick={ritual.flipAll}
              >
                全部翻開
              </PillButton>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {ritual.showResult && practice && (
        <div ref={practiceRef} className="scroll-mt-20">
          <PracticeStep
            reader={reader}
            request={aiRequest}
            onDone={() => setPracticeDone(true)}
          />
        </div>
      )}

      <AnimatePresence>
        {showResult && (
          <motion.div
            ref={resultRef}
            key="result"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="scroll-mt-20 pt-8"
          >
            {saveFailed && (
              <p
                role="status"
                className="border-champagne-soft text-muted-foreground mx-auto mb-4 max-w-2xl rounded-xl border px-4 py-2 text-center text-sm"
              >
                這次的紀錄沒有保存成功，但你仍然可以看完解讀。
              </p>
            )}
            <ReadingResult
              spread={spread}
              question={question.trim()}
              cards={drawn}
              createdAt={createdAt}
              showHeader={false}
              extra={
                <ReaderSection
                  reader={reader}
                  reading={aiRequest}
                  recordId={recordId}
                  store={store}
                  autoStart
                />
              }
            />
            {spreadId === "daily" && (
              <p className="text-muted-foreground mt-8 text-center text-sm">
                今天的牌已經抽好了。台灣時間午夜過後，可以再抽新的一張。
              </p>
            )}
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {/* The daily card cannot be redrawn the same day (US-25 AC2). */}
              {spreadId !== "daily" && (
                <PillButton onClick={restart}>再占一次</PillButton>
              )}
              <PillLink href="/readings" variant="ghost">
                查看紀錄
              </PillLink>
            </div>
            <p className="text-muted-foreground mt-8 text-center text-xs">
              塔羅是自我覺察的鏡子，而非命定的答案。最終的選擇，永遠在你手中。
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {flights.map((f) => (
        <FlyingCard key={f.key} flight={f} onLanded={() => handleLanded(f)} />
      ))}
    </>
  );
}
