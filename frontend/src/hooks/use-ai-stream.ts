"use client";

import { useState } from "react";

import {
  StreamError,
  streamFromApi,
  THINKING_PAUSE_MS,
} from "@/lib/api/stream";

export type AiStreamStatus =
  "idle" | "loading" | "streaming" | "done" | "error";

interface AiStreamState {
  status: AiStreamStatus;
  text: string;
  error: string;
  /** Self-harm signs: show helplines and no retry (SEC-01 AC4). */
  crisis: boolean;
  /** False when trying again cannot help, e.g. today's limit is used up (US-21, US-22). */
  retryable: boolean;
}

const FALLBACK_ERROR = "解讀師暫時沒有回應，請稍後再試一次。";

/**
 * One AI reply streamed from the backend: loading → streaming → done or error.
 * Shared by the main reading and the follow-ups so errors and crisis replies are
 * handled the same way everywhere (US-12, SEC-01).
 */
export function useAiStream(
  stream: typeof streamFromApi = streamFromApi,
  initial: { status?: AiStreamStatus; text?: string } = {},
) {
  const [state, setState] = useState<AiStreamState>({
    status: initial.status ?? "idle",
    text: initial.text ?? "",
    error: "",
    crisis: false,
    retryable: true,
  });

  /** Streams the reply; resolves to the full text, or null when it failed. */
  const run = async (
    path: Parameters<typeof streamFromApi>[0],
    body: Parameters<typeof streamFromApi>[1],
  ): Promise<string | null> => {
    setState({
      status: "loading",
      text: "",
      error: "",
      crisis: false,
      retryable: true,
    });
    try {
      const full = await stream(
        path,
        body,
        (chunk) =>
          setState((s) => ({
            ...s,
            status: "streaming",
            text: s.text + chunk,
          })),
        { minDelayMs: THINKING_PAUSE_MS },
      );
      setState((s) => ({ ...s, status: "done" }));
      return full;
    } catch (e) {
      setState((s) => ({
        ...s,
        status: "error",
        error: e instanceof Error ? e.message : FALLBACK_ERROR,
        crisis: e instanceof StreamError && e.crisis,
        retryable: !(e instanceof StreamError) || e.retryable,
      }));
      return null;
    }
  };

  const reset = () =>
    setState({
      status: "idle",
      text: "",
      error: "",
      crisis: false,
      retryable: true,
    });

  const busy = state.status === "loading" || state.status === "streaming";

  return { ...state, busy, run, reset };
}
