/** Pure helpers for the track record page (Milestone 4), kept apart from the component so they can be tested. */

/** "2 h 10 min", "45 min", "3 d 4 h". */
export function durationText(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "–";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}

export function percentText(value: number | null): string {
  return value === null ? "–" : `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}

/** The last `count` months as YYYY-MM, newest first (Lagos time is close enough for month labels). */
export function recentMonths(now: Date, count: number): string[] {
  const months: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push(date.toISOString().slice(0, 7));
  }
  return months;
}

export function monthLabel(month: string): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? month : date.toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
}

/** Seats V1 to V5 in order, each with its vote or "–" when that validator did not vote. */
export function seatRow<T extends { seat: number | null }>(votes: readonly T[], seats = 5): Array<{ seat: number; vote: T | null }> {
  return Array.from({ length: seats }, (_, index) => ({ seat: index + 1, vote: votes.find((vote) => vote.seat === index + 1) ?? null }));
}

/** Quick Rounds score from round views: state 4 = UP won, 5 = DOWN won; favourite = bigger pool; level or empty pools don't count. */
export function quickRoundsScore(rounds: ReadonlyArray<{ upPool: bigint; downPool: bigint; state: number }>): { settled: number; scored: number; right: number } {
  let settled = 0; let scored = 0; let right = 0;
  for (const round of rounds) {
    if (round.state !== 4 && round.state !== 5) continue;
    settled += 1;
    if (round.upPool === round.downPool || round.upPool === 0n || round.downPool === 0n) continue;
    scored += 1;
    if ((round.upPool > round.downPool) === (round.state === 4)) right += 1;
  }
  return { settled, scored, right };
}
