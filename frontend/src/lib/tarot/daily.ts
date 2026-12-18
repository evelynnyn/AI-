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
