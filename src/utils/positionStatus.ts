import type { WalletPositionRecord } from "../markets/marketApi";

/**
 * What a wallet's market position should say in Portfolio and Claims.
 *
 * Market status on the contract: 0 OPEN, 1 CLOSED, 2 DISPUTED, 3 SETTLED, 4 REFUNDABLE, 5 CANCELLED, 6 ARBITRATION.
 * Outcome: 0 UNRESOLVED, 1 YES, 2 NO, 3 INVALID.
 *
 * A refunded market never gets a YES or NO: one that closed without both sides (or timed out) becomes REFUNDABLE
 * and one the owner cancelled becomes CANCELLED, and both keep outcome 0. Reading outcome 0 as "Pending" made
 * finished refunds look unfinished, so every label here starts from the status, not the outcome.
 */
export type PositionPhase = "open" | "settled" | "refund" | "unknown";

export type PositionView = {
  phase: PositionPhase;
  /** Words after "Market #N ·", e.g. "Refunded · Claimed". */
  headline: string;
  /** The market's state alone, without the claim part. */
  marketLabel: string;
  outcomeLabel: string;
  /** Label and value for the payout row. */
  payoutLabel: string;
  payoutValue: string;
  /** Payout as a number, or null when it is not known yet. */
  payoutAmount: number | null;
  claimLabel: string;
  /** Net result for the wallet, or null when it is not settled or not known. */
  profit: number | null;
  claimed: boolean;
  /** True when the wallet has something to claim now. */
  canClaim: boolean;
  /** True when this wallet won a YES/NO market. */
  won: boolean;
};

type PositionInput = Pick<WalletPositionRecord, "status" | "outcome" | "claimed" | "yesStake" | "noStake" | "claimableAmount"> & {
  /** What the position was owed at settlement, claimed or not. Older account data leaves it out. */
  payoutAmount?: string;
};

const WAITING_LABELS: Record<number, string> = {
  // On-chain status 0 stays in place until the bot records the close, even after the closing time has passed,
  // so "Open" would be misleading. "Awaiting result" is true in both cases.
  0: "Awaiting result",
  1: "Awaiting result",
  2: "Result under review",
  6: "In arbitration",
};

function amount(value: string | undefined): number {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) ? parsed : 0;
}

function trimmed(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 6, useGrouping: false });
}

/** Why a market was refunded, from its status and outcome. Null when it was not refunded. */
export function refundReason(status: number, outcome: number): string | null {
  if (status === 5) return "Market cancelled";
  if (status === 4) return "No result";
  if (status === 3 && outcome === 3) return "Invalid result";
  return null;
}

export function describePosition(position: PositionInput): PositionView {
  const yes = amount(position.yesStake);
  const no = amount(position.noStake);
  const stake = yes + no;
  const claimed = Boolean(position.claimed);
  const claimable = amount(position.claimableAmount);
  const reason = refundReason(position.status, position.outcome);

  if (reason) {
    // A refund pays the stake back, so the net result is always zero.
    const owed = position.payoutAmount !== undefined ? amount(position.payoutAmount) : claimed ? stake : claimable;
    return {
      phase: "refund",
      headline: claimed ? "Refunded · Claimed" : "Refunded",
      marketLabel: "Refunded",
      outcomeLabel: `${reason}: stakes refunded`,
      payoutLabel: claimed ? "Refund paid" : "Refund to claim",
      payoutValue: trimmed(owed),
      payoutAmount: owed,
      claimLabel: claimed ? "Claimed" : "Refund ready, open Claims",
      profit: 0,
      claimed,
      canClaim: !claimed && stake > 0,
      won: false,
    };
  }

  if (position.status === 3 && (position.outcome === 1 || position.outcome === 2)) {
    const winningStake = position.outcome === 1 ? yes : no;
    const won = winningStake > 0;
    const outcomeLabel = position.outcome === 1 ? "YES" : "NO";
    if (!won) {
      return {
        phase: "settled",
        headline: "Settled",
        marketLabel: "Settled",
        outcomeLabel,
        payoutLabel: "Payout",
        payoutValue: "0",
        payoutAmount: 0,
        claimLabel: "Nothing to claim, this prediction lost",
        profit: -stake,
        claimed,
        canClaim: false,
        won: false,
      };
    }
    // Claimed winnings no longer show as claimable, so the paid amount comes from payoutAmount when the
    // account data has it. Without it the amount is unknown and no profit is shown, rather than a false loss.
    const owed = position.payoutAmount !== undefined ? amount(position.payoutAmount) : claimed ? null : claimable;
    return {
      phase: "settled",
      headline: claimed ? "Settled · Claimed" : "Settled",
      marketLabel: "Settled",
      outcomeLabel,
      payoutLabel: claimed ? "Winnings paid" : "Winnings to claim",
      payoutValue: owed === null ? "Paid" : trimmed(owed),
      payoutAmount: owed,
      claimLabel: claimed ? "Claimed" : "Ready to claim, open Claims",
      profit: owed === null ? null : owed - stake,
      claimed,
      canClaim: !claimed && (owed ?? 0) > 0,
      won: true,
    };
  }

  const waiting = WAITING_LABELS[position.status];
  if (waiting) {
    return {
      phase: "open",
      headline: waiting,
      marketLabel: waiting,
      outcomeLabel: "Not decided yet",
      payoutLabel: "Payout",
      payoutValue: "After the result",
      payoutAmount: null,
      claimLabel: "Not settled yet",
      profit: null,
      claimed,
      canClaim: false,
      won: false,
    };
  }

  return {
    phase: "unknown",
    headline: "Status unavailable",
    marketLabel: "Status unavailable",
    outcomeLabel: "Unavailable",
    payoutLabel: "Payout",
    payoutValue: "Unavailable",
    payoutAmount: null,
    claimLabel: claimed ? "Claimed" : "Unavailable",
    profit: null,
    claimed,
    canClaim: false,
    won: false,
  };
}
