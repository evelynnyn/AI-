"use client";

import { useEffect, useRef, useState } from "react";

import type { ReadingCreate, ReadingStore } from "@/lib/history/types";

/**
 * Saves a new reading once the store is known (US-13). If the cards are drawn before
 * the session check finishes, the save waits for it instead of being dropped.
 */
export function useSaveReading(store: ReadingStore | null) {
  const [recordId, setRecordId] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const waiting = useRef<ReadingCreate | null>(null);
  /** Bumped by reset(); results of saves started before it are ignored (US-13 AC13). */
  const generation = useRef(0);

  const create = (target: ReadingStore, data: ReadingCreate) => {
    waiting.current = null;
    const started = generation.current;
    target
      .create(data)
      .then((saved) => {
        if (started === generation.current) setRecordId(saved.id);
      })
      .catch(() => {
        if (started === generation.current) setSaveFailed(true);
      });
  };

  useEffect(() => {
    if (store && waiting.current) create(store, waiting.current);
  }, [store]);

  const save = (data: ReadingCreate) => {
    if (store) create(store, data);
    else waiting.current = data;
  };

  /** Start over for a new reading. */
  const reset = () => {
    generation.current += 1;
    waiting.current = null;
    setRecordId(null);
    setSaveFailed(false);
  };

  return { save, reset, recordId, saveFailed };
}
