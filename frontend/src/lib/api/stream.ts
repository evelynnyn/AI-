import { createClient } from "@/lib/supabase/client";

import { createApiClient } from "./client";
import type { components } from "./types";

export type AiReadingRequest = components["schemas"]["AiReadingRequest"];
export type FollowUpRequest = components["schemas"]["FollowUpRequest"];
export type SuggestionsRequest = components["schemas"]["SuggestionsRequest"];
export type PracticeRequest = components["schemas"]["PracticeRequest"];
export type AiStreamPath =
  "/api/v1/ai/reading" | "/api/v1/ai/follow-up" | "/api/v1/ai/practice";

/**
 * The stream failed. `crisis` means show helplines and no retry (SEC-01);
 * `retryable` is false when trying again cannot help, e.g. today's limit is used up (US-21, US-22).
 */
export class StreamError extends Error {
  constructor(
    message: string,
    public crisis = false,
    public retryable = true,
  ) {
    super(message);
    this.name = "StreamError";
  }
}

/** Pause before the reader starts talking ("正在看牌……"); overlaps the AI's own wait. */
export const THINKING_PAUSE_MS = 1500;

const DEFAULT_ERROR = "解讀師暫時沒有回應，請稍後再試一次。";
const CUT_OFF = "與解讀師的連線中斷了，請再試一次。";

type FetchImpl = (input: Request) => Promise<Response>;

/**
 * AI endpoints are open to guests. A signed-in user's token is attached so the daily
 * limit counts their account rather than the shared network (US-21 AC4).
 */
const aiClient = () =>
  createApiClient(async () => {
    try {
      const { data } = await createClient().auth.getSession();
      return data.session?.access_token;
    } catch {
      return undefined; // no Supabase settings (tests) or no session: a guest
    }
  });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Read an NDJSON stream from the AI endpoints (format in backend/app/services/ai.py).
 * Calls onText for each piece, returns the full text, and throws StreamError with a
 * friendly message on failure; text already shown stays on screen (US-12).
 */
export async function streamFromApi(
  path: AiStreamPath,
  body: AiReadingRequest | FollowUpRequest | PracticeRequest,
  onText: (chunk: string) => void,
  {
    signal,
    minDelayMs = 0,
    fetchImpl,
  }: { signal?: AbortSignal; minDelayMs?: number; fetchImpl?: FetchImpl } = {},
): Promise<string> {
  const api = aiClient();
  const options = { parseAs: "stream" as const, signal, fetch: fetchImpl };
  let result;
  try {
    [result] = await Promise.all([
      path === "/api/v1/ai/reading"
        ? api.POST(path, { ...options, body: body as AiReadingRequest })
        : path === "/api/v1/ai/practice"
          ? api.POST(path, { ...options, body: body as PracticeRequest })
          : api.POST(path, { ...options, body: body as FollowUpRequest }),
      sleep(minDelayMs),
    ]);
  } catch {
    throw new StreamError("網路連線不穩定，請確認連線後再試一次。");
  }

  const { response, error } = result;
  if (!response.ok || !response.body) {
    const detail = (error as { detail?: unknown } | undefined)?.detail;
    // 429: this visitor's daily limit; 503: the site limit or AI settings. Retrying won't help.
    const retryable = response.status !== 429 && response.status !== 503;
    throw new StreamError(
      typeof detail === "string" ? detail : DEFAULT_ERROR,
      false,
      retryable,
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";
  let finished = false;

  const handleLine = (line: string) => {
    if (!line.trim()) return;
    const data = JSON.parse(line) as {
      t?: string;
      done?: boolean;
      error?: string;
      crisis?: boolean;
    };
    if (data.error) throw new StreamError(data.error, data.crisis === true);
    if (data.t) {
      full += data.t;
      onText(data.t);
    }
    if (data.done) finished = true;
  };

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(handleLine);
    }
    handleLine(buffer);
  } catch (e) {
    // A dropped connection or a garbled line shows the friendly message (US-12 AC5).
    if (e instanceof StreamError) throw e;
    throw new StreamError(CUT_OFF);
  }

  if (!finished) throw new StreamError(CUT_OFF);
  return full;
}

/**
 * Three suggested follow-ups (US-10). `generated` is false when the AI failed and the
 * server sent generic questions; those are shown but not saved (US-10 AC5).
 */
export async function fetchSuggestions(
  body: SuggestionsRequest,
  fetchImpl?: FetchImpl,
): Promise<{ suggestions: string[]; generated: boolean }> {
  const { data } = await aiClient().POST("/api/v1/ai/follow-up/suggestions", {
    body,
    fetch: fetchImpl,
  });
  return {
    suggestions: data?.suggestions ?? [],
    generated: data?.generated ?? false,
  };
}
