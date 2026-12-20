import type { SavedReading } from "@/lib/history/types";

const taipeiDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Taipei",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The calendar day in Taiwan, e.g. "2026-12-17"; the daily card resets at Taiwan midnight (US-25 AC3). */
export function taipeiDay(date: Date | string): string {
  return taipeiDate.format(typeof date === "string" ? new Date(date) : date);
}

/** Today's daily card, if one was already drawn; the newest wins (US-25 AC2). */
export function findTodaysDaily(
  readings: SavedReading[],
  now: Date = new Date(),
): SavedReading | null {
  const today = taipeiDay(now);
  return (
    readings
      .filter((r) => r.spread === "daily" && taipeiDay(r.created_at) === today)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null
  );
}

/**
 * This device's copy of today's daily card. Guests keep readings in the browser and
 * signed-in users in their account, which cannot see each other; the copy makes one card
 * a day hold on this device whether the user signs in or out (US-25 AC5).
 */
export const DEVICE_DAILY_KEY = "star-tarot:daily-card";

export function rememberDaily(
  reading: Pick<SavedReading, "question" | "reader" | "cards" | "created_at">,
  storage: () => Storage = () => localStorage,
) {
  const copy: SavedReading = {
    id: `device-${taipeiDay(reading.created_at)}`,
    spread: "daily",
    interpretation: null,
    suggestions: [],
    follow_ups: [],
    ...reading,
  };
  try {
    storage().setItem(DEVICE_DAILY_KEY, JSON.stringify(copy));
  } catch {
    // Storage disabled: the account or guest history still holds the card.
  }
}

export function rememberedDaily(
  now: Date = new Date(),
  storage: () => Storage = () => localStorage,
): SavedReading | null {
  try {
    const raw = storage().getItem(DEVICE_DAILY_KEY);
    if (!raw) return null;
    const copy = JSON.parse(raw) as SavedReading;
    return copy?.spread === "daily" &&
      copy.created_at &&
      taipeiDay(copy.created_at) === taipeiDay(now)
      ? copy
      : null;
  } catch {
    return null;
  }
}
