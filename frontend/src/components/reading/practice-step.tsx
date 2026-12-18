"use client";

import { motion } from "framer-motion";
import { useState } from "react";

import { PillButton } from "@/components/common/pill-button";
import { useAiStream } from "@/hooks/use-ai-stream";
import { streamFromApi, type AiReadingRequest } from "@/lib/api/stream";
import { PRACTICE_MAX } from "@/lib/limits";
import type { Reader } from "@/lib/tarot/readers";
import { stripMarkdown } from "@/lib/tarot/safety";

import { AiError } from "./ai-error";
import { AiNotice } from "./ai-notice";
import { ReaderAvatar } from "./reader-avatar";

interface PracticeStepProps {
  reader: Reader;
  request: AiReadingRequest;
  /** Called when the feedback is in, or the learner skips it: show the full reading. */
  onDone: () => void;
  /** For tests: replaces the network call. */
  stream?: typeof streamFromApi;
}

/**
 * Practice mode (US-27): after the cards are flipped, the learner writes their own
 * reading first; the reader says what was read well and what was missed, then the
 * full reading follows.
 */
export function PracticeStep({
  reader,
  request,
  onDone,
  stream = streamFromApi,
}: PracticeStepProps) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const ai = useAiStream(stream);

  const ask = async (mine: string) => {
    const reply = await ai.run("/api/v1/ai/practice", {
      ...request,
      user_reading: mine,
    });
    if (reply !== null) onDone();
  };

  const submit = () => {
    const mine = draft.trim();
    // An empty reading is caught here, before anything is sent (US-27 AC3).
    if (!mine) {
      setError("請先寫下你的解讀");
      return;
    }
    setError(null);
    setSubmitted(mine);
    void ask(mine);
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label="練習模式"
      className="border-champagne/60 bg-surface/50 mx-auto mt-8 w-full max-w-2xl rounded-2xl border p-5 text-left"
    >
      <h2 className="font-serif-tc text-champagne text-center text-base font-bold tracking-[0.15em]">
        練習模式
      </h2>

      {submitted === null ? (
        <form
          noValidate
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <p className="text-muted-foreground text-center text-sm leading-relaxed">
            看著翻開的牌，先寫下你覺得它們在說什麼。
            <br className="hidden sm:inline" />
            送出後，{reader.name}
            會告訴你哪裡解得好、漏了哪些象徵，再看完整解讀。
          </p>
          <label htmlFor="practice-reading" className="sr-only">
            我的解讀
          </label>
          <textarea
            id="practice-reading"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
            }}
            rows={5}
            maxLength={PRACTICE_MAX}
            aria-invalid={!!error}
            placeholder="例如：過去的愚者代表我當初很衝動地開始……"
            className="border-champagne-soft bg-abyss/50 text-cream placeholder:text-muted-foreground/70 focus:border-champagne mt-4 w-full resize-none rounded-xl border px-3 py-2 text-[15px] leading-relaxed focus:outline-none"
          />
          <div className="mt-1 flex justify-between text-xs">
            <span
              role={error ? "alert" : undefined}
              className="text-destructive"
            >
              {error}
            </span>
            <span className="text-muted-foreground">
              {draft.length} / {PRACTICE_MAX}
            </span>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <PillButton type="submit">送出我的解讀</PillButton>
            <PillButton variant="ghost" onClick={onDone}>
              略過，直接看解讀
            </PillButton>
          </div>
        </form>
      ) : (
        <>
          <p className="text-champagne mt-4 text-xs tracking-[0.15em]">
            我的解讀
          </p>
          <p className="border-champagne/30 bg-wine/40 text-cream mt-1 rounded-xl border px-4 py-2 text-[15px] leading-relaxed whitespace-pre-wrap">
            {submitted}
          </p>

          <div
            role="region"
            aria-label="解讀師的回饋"
            aria-live="polite"
            className="mt-4 flex items-start gap-3"
          >
            <ReaderAvatar reader={reader} className="mt-1 size-10" />
            <div className="text-cream min-w-0 flex-1 text-[15px] leading-loose">
              {ai.status === "loading" && (
                <p className="text-muted-foreground animate-pulse">
                  {reader.name}正在看你的解讀……
                </p>
              )}
              {ai.text && (
                <p className="whitespace-pre-wrap">{stripMarkdown(ai.text)}</p>
              )}
              {ai.status === "error" && (
                <AiError
                  error={ai.error}
                  crisis={ai.crisis}
                  retryable={ai.retryable}
                  onRetry={() => void ask(submitted)}
                  onCancel={onDone}
                  className="mt-3"
                />
              )}
              <AiNotice className="mt-2" />
            </div>
          </div>
        </>
      )}
    </motion.section>
  );
}
