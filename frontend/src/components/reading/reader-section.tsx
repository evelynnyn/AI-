"use client";

import { useEffect, useRef, useState } from "react";

import type { AiReadingRequest } from "@/lib/api/stream";
import type {
  FollowUpTurn,
  ReadingStore,
  ReadingUpdate,
} from "@/lib/history/types";
import type { Reader } from "@/lib/tarot/readers";

import { FollowUpChat } from "./follow-up-chat";
import { ReaderMessage } from "./reader-message";

interface ReaderSectionProps {
  reader: Reader;
  reading: AiReadingRequest;
  /** The saved reading to write the AI reading and follow-ups into (US-14). */
  recordId: string | null;
  store: ReadingStore | null;
  initialAiReading?: string | null;
  initialFollowUps?: FollowUpTurn[];
  initialSuggestions?: string[];
  autoStart?: boolean;
  /** Called after a write is saved, so the history list can keep its copy current (US-14 AC8). */
  onSaved?: (patch: ReadingUpdate) => void;
}

/** The AI reader: main reading, then follow-ups. Used by the flow and the history page. */
export function ReaderSection({
  reader,
  reading,
  recordId,
  store,
  initialAiReading,
  initialFollowUps,
  initialSuggestions,
  autoStart = false,
  onSaved,
}: ReaderSectionProps) {
  const [aiReading, setAiReading] = useState(initialAiReading ?? undefined);

  // The AI reading can finish before the record is created, and the callbacks below
  // keep the props of the render they were made in, so read the latest from refs and
  // hold writes until the record exists (US-14 AC5).
  const target = useRef({ recordId, store, onSaved });
  const unsaved = useRef<ReadingUpdate>({});

  const flush = () => {
    const { recordId: id, store: s, onSaved: saved } = target.current;
    if (!id || !s || Object.keys(unsaved.current).length === 0) return;
    const patch = unsaved.current;
    unsaved.current = {};
    // Saving is best effort; the reading on screen stays either way.
    s.update(id, patch)
      .then(() => saved?.(patch))
      .catch(() => {});
  };

  useEffect(() => {
    target.current = { recordId, store, onSaved };
    flush();
  }, [recordId, store, onSaved]);

  const save = (patch: ReadingUpdate) => {
    unsaved.current = { ...unsaved.current, ...patch };
    flush();
  };

  return (
    <>
      <ReaderMessage
        reader={reader}
        request={reading}
        initialText={initialAiReading}
        autoStart={autoStart}
        onComplete={(text) => {
          setAiReading(text);
          save({ interpretation: text });
        }}
      />
      {aiReading && (
        <FollowUpChat
          reader={reader}
          reading={reading}
          aiReading={aiReading}
          initialTurns={initialFollowUps}
          initialSuggestions={initialSuggestions}
          onTurnsChange={(follow_ups) => save({ follow_ups })}
          onSuggestions={(suggestions) => save({ suggestions })}
        />
      )}
    </>
  );
}
