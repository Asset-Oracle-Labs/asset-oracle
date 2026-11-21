/**
 * Night rule, the same as the backend's (publicationVerification.ts): validators are not expected to vote at night
 * (Lagos time, UTC+1). A market's voting window is 3 hours after close (sports 4 hours); when that deadline would
 * fall after 22:00 or before 11:00 Lagos time, it moves to 11:00 that morning.
 */
const DAY = 86_400;
const LAGOS_OFFSET = 3600;
const NIGHT_STARTS = 22 * 3600;
const MORNING_DEADLINE = 11 * 3600;
const SPORTS_SOURCES = new Set(["football-data", "api-nba", "api-football"]);

export function challengePeriodSecondsFor(sourceId: string | null | undefined, closeTimeSeconds: number): number {
  const base = SPORTS_SOURCES.has(String(sourceId ?? "").trim().toLowerCase()) ? 14_400 : 10_800;
  const deadline = closeTimeSeconds + base;
  const second = (((deadline + LAGOS_OFFSET) % DAY) + DAY) % DAY;
  if (!(second > NIGHT_STARTS || second < MORNING_DEADLINE)) return base;
  return deadline - second + MORNING_DEADLINE + (second > NIGHT_STARTS ? DAY : 0) - closeTimeSeconds;
}
