/**
 * "Right now" row on Browse markets (owner-approved, 5 Dec 2026): Closing soon, Market of the day, Your markets.
 * Each card's colour shows how close it is to closing.
 */
export type Urgency = "hot" | "warm" | "mild" | "calm";

/** Pure: under 30 minutes is hot (red, glowing), under an hour warm (orange), under a day mild (yellow), else calm. */
export function urgencyOf(closesAt: string | undefined, nowMs: number): Urgency {
  const left = Date.parse(closesAt ?? "") - nowMs;
  if (!Number.isFinite(left)) return "calm";
  if (left < 30 * 60_000) return "hot";
  if (left < 60 * 60_000) return "warm";
  if (left < 24 * 3_600_000) return "mild";
  return "calm";
}

/** Pure: how much of the last day before closing has gone (0–100), for the bar under each card. */
export function timeGonePercent(closesAt: string | undefined, nowMs: number): number {
  const left = Date.parse(closesAt ?? "") - nowMs;
  if (!Number.isFinite(left)) return 0;
  return Math.round(Math.max(0, Math.min(1, 1 - left / (24 * 3_600_000))) * 100);
}

/** Pure: "14m left", "2h 10m left", "1d 4h left". */
export function leftLabel(closesAt: string | undefined, nowMs: number): string {
  const left = Date.parse(closesAt ?? "") - nowMs;
  if (!Number.isFinite(left) || left <= 0) return "Closing";
  const minutes = Math.floor(left / 60_000);
  if (minutes < 60) return `${Math.max(1, minutes)}m left`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h${minutes % 60 ? ` ${minutes % 60}m` : ""} left`;
  return `${Math.floor(hours / 24)}d${hours % 24 ? ` ${hours % 24}h` : ""} left`;
}
