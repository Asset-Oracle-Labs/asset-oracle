/** Milestone 4: the dispute window, explained the same way on every market (pure, so it can be tested). */

/** "2 h 10 min", "45 min", "under a minute". */
export function durationLeft(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 60_000) return "under a minute";
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 48 ? `${hours} h ${minutes % 60} min` : `${Math.floor(hours / 24)} d ${hours % 24} h`;
}

function windowLength(seconds: number): string {
  if (!(seconds > 0)) return "a set time";
  const hours = seconds / 3600;
  return hours >= 1 && Number.isInteger(hours) ? `${hours} hour${hours === 1 ? "" : "s"}` : `${Math.round(seconds / 60)} minutes`;
}

/**
 * stage: the market's Verify question status (1 voting, 2 proposed, 3 disputed, 4 final) or null before it is asked;
 * status: the market's own status (0 open, 1 closed, 3 settled, 4 refundable, 5 cancelled).
 */
export function disputeWindowText(input: { stage: number | null; status: number; disputed: boolean; windowSeconds: number; deposit: string | null }): string {
  const length = windowLength(input.windowSeconds);
  const deposit = input.deposit ? ` with a refundable deposit of ${input.deposit}` : "";
  if (input.status === 3 || input.stage === 4) {
    return input.disputed
      ? "Closed. This result was disputed, the validators reviewed it again, and their decision is final."
      : "Closed. No one disputed this result, so it became final.";
  }
  if (input.status === 4 || input.status === 5) return "Not needed: this market was refunded.";
  if (input.stage === 3) return "A dispute was filed. The validators are reviewing the result again.";
  if (input.stage === 1) return `Opens when the validators agree on a result. It then stays open for ${length}: anyone who staked can dispute once${deposit}.`;
  return `After the market closes and the validators agree on a result, anyone who staked has ${length} to dispute it once${deposit}.`;
}
