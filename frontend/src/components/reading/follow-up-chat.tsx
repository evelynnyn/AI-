"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { PillButton } from "@/components/common/pill-button";
import { useAiStream } from "@/hooks/use-ai-stream";
import {
  fetchSuggestions,
  streamFromApi,
  type AiReadingRequest,
} from "@/lib/api/stream";
import type { FollowUpTurn } from "@/lib/history/types";
import { MAX_FOLLOW_UPS, QUESTION_MAX } from "@/lib/limits";
import type { Reader } from "@/lib/tarot/readers";
import { stripMarkdown } from "@/lib/tarot/safety";
import { cn } from "@/lib/utils";

import { AiNotice } from "./ai-notice";
import { AiError } from "./ai-error";
import { ReaderAvatar } from "./reader-avatar";

interface FollowUpChatProps {
  reader: Reader;
  reading: AiReadingRequest;
  aiReading: string;
  initialTurns?: FollowUpTurn[];
  /** Suggestions saved earlier; when given, the AI is not asked again (US-10 AC3). */
  initialSuggestions?: string[];
  onTurnsChange?: (turns: FollowUpTurn[]) => void;
  onSuggestions?: (suggestions: string[]) => void;
  /** For tests: replace the network calls. */
  stream?: typeof streamFromApi;
  suggest?: typeof fetchSuggestions;
}

/** Follow-up chat after the reading: suggested questions plus a chat box (US-09, US-10). */
export function FollowUpChat({
  reader,
  reading,
  aiReading,
  initialTurns = [],
  initialSuggestions,
  onTurnsChange,
  onSuggestions,
  stream = streamFromApi,
  suggest = fetchSuggestions,
}: FollowUpChatProps) {
  const [turns, setTurns] = useState<FollowUpTurn[]>(initialTurns);
  /** The question being answered right now; its reply streams through `ai`. */
  const [pending, setPending] = useState<string | null>(null);
  const ai = useAiStream(stream);
  const [input, setInput] = useState("");
  const [suggestions, setSuggestions] = useState<string[] | null>(
    initialSuggestions?.length ? initialSuggestions : null,
  );
  const suggestionsRequested = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const remaining = MAX_FOLLOW_UPS - turns.length;
  const busy = ai.busy;
  const usedUp = remaining <= 0;

  // Suggested follow-ups: once per reading, then saved with it.
  useEffect(() => {
    if (suggestions || suggestionsRequested.current) return;
    const timer = setTimeout(async () => {
      suggestionsRequested.current = true;
      try {
        const { suggestions: list, generated } = await suggest({
          ...reading,
          ai_reading: aiReading,
        });
        setSuggestions(list);
        // Generic fallbacks are not saved, so reopening the reading asks the AI again.
        if (generated && list.length) onSuggestions?.(list);
      } catch {
        setSuggestions([]); // optional help; typing a question still works
      }
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only once on mount
  }, []);

  useEffect(() => {
    if (pending)
      bottomRef.current?.scrollIntoView?.({
        behavior: "smooth",
        block: "nearest",
      });
  }, [ai.status, turns.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const ask = async (raw: string) => {
    const question = raw.trim();
    if (!question || busy || usedUp) return;
    setInput("");
    setPending(question);
    const answer = await ai.run("/api/v1/ai/follow-up", {
      ...reading,
      ai_reading: aiReading,
      history: turns,
      follow_up: question,
    });
    // A failed follow-up does not count; it stays on screen to retry or cancel.
    if (answer === null) return;
    const next = [...turns, { question, answer }];
    setTurns(next);
    setPending(null);
    ai.reset();
    onTurnsChange?.(next);
  };

  const cancel = () => {
    setPending(null);
    ai.reset();
  };

  const asked = new Set([...turns.map((t) => t.question), pending]);
  const visibleSuggestions = (suggestions ?? []).filter((s) => !asked.has(s));

  return (
    <section
      className="border-champagne/30 bg-surface/40 mt-4 rounded-2xl border p-4 sm:p-5"
      aria-label="追問解讀師"
    >
      <header className="flex items-baseline justify-between gap-2">
        <h3 className="font-serif-tc text-champagne text-base font-bold tracking-[0.15em]">
          繼續問{reader.name}
        </h3>
        <span className="text-muted-foreground text-xs">
          {usedUp ? "追問次數已用完" : `還可以追問 ${remaining} 次`}
        </span>
      </header>
      <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
        針對這次抽到的牌繼續提問，解讀師不會重新抽牌。
      </p>
      <AiNotice className="mt-0.5" />

      <div className="mt-4 flex flex-col gap-3">
        {turns.map((t, i) => (
          <Exchange
            key={i}
            reader={reader}
            question={t.question}
            answer={t.answer}
          />
        ))}
        {pending !== null && (
          <Exchange
            reader={reader}
            question={pending}
            answer={ai.text}
            loading={ai.status === "loading"}
            streaming={ai.status === "streaming"}
          >
            {ai.status === "error" && (
              <AiError
                error={ai.error}
                crisis={ai.crisis}
                retryable={ai.retryable}
                onRetry={() => ask(pending)}
                onCancel={cancel}
              />
            )}
          </Exchange>
        )}
        <div ref={bottomRef} />
      </div>

      {usedUp ? (
        <p className="border-champagne-soft bg-abyss/50 text-cream mt-4 rounded-xl border p-4 text-center text-sm leading-relaxed">
          這次的追問就先到這裡吧。讓牌的訊息在心裡沉澱一下，
          <br className="hidden sm:inline" />
          改天帶著新的心情，再來好好占卜一次。
        </p>
      ) : (
        <>
          {pending === null && (
            <div className="mt-4 flex flex-wrap gap-2">
              {suggestions === null ? (
                <span className="text-muted-foreground animate-pulse text-xs">
                  正在想你可能想問的問題……
                </span>
              ) : (
                visibleSuggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => ask(s)}
                    className="border-champagne-soft bg-abyss/40 text-cream hover:border-champagne hover:bg-wine/40 rounded-full border px-3 py-1.5 text-left text-sm transition"
                  >
                    {s}
                  </button>
                ))
              )}
            </div>
          )}

          <form
            className="mt-3 flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                // Enter sends, Shift+Enter breaks the line; not while choosing IME characters.
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  ask(input);
                }
              }}
              rows={2}
              maxLength={QUESTION_MAX}
              disabled={busy}
              placeholder="想再問些什麼？"
              aria-label="輸入追問"
              className="border-champagne-soft bg-abyss/50 text-cream placeholder:text-muted-foreground/70 focus:border-champagne min-w-0 flex-1 resize-none rounded-xl border px-3 py-2 text-[15px] leading-relaxed focus:outline-none disabled:opacity-60"
            />
            <PillButton
              type="submit"
              className="shrink-0 px-5 py-2.5"
              disabled={busy || !input.trim()}
            >
              詢問
            </PillButton>
          </form>
        </>
      )}
    </section>
  );
}

/** Split replies longer than two paragraphs into one bubble per paragraph. */
function toBubbles(answer: string): string[] {
  const paragraphs = stripMarkdown(answer)
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length > 2) return paragraphs;
  return paragraphs.length ? [paragraphs.join("\n\n")] : [];
}

function Exchange({
  reader,
  question,
  answer,
  loading = false,
  streaming = false,
  children,
}: {
  reader: Reader;
  question: string;
  answer: string;
  loading?: boolean;
  streaming?: boolean;
  children?: React.ReactNode;
}) {
  const bubbles = toBubbles(answer);
  return (
    <>
      <p className="border-champagne/30 bg-wine/60 text-cream ml-10 self-end rounded-2xl rounded-br-sm border px-4 py-2 text-[15px] leading-relaxed whitespace-pre-wrap">
        {question}
      </p>
      <div className="mr-4 flex items-start gap-2">
        <ReaderAvatar reader={reader} className="mt-1 size-8" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {loading && (
            <p className="text-muted-foreground animate-pulse py-2 text-sm">
              {reader.name}正在看牌……
            </p>
          )}
          {bubbles.map((text, i) => (
            <motion.p
              key={i}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className={cn(
                "border-champagne/20 bg-abyss/50 text-cream rounded-2xl border px-4 py-3 text-[15px] leading-loose whitespace-pre-wrap",
                i === 0 && "rounded-tl-sm",
              )}
            >
              {text}
              {streaming && i === bubbles.length - 1 && (
                <span
                  aria-hidden
                  className="bg-champagne ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse"
                />
              )}
            </motion.p>
          ))}
          {children}
        </div>
      </div>
    </>
  );
}
