/**
 * The owner's read-only Validation page (Admin › Validation): which markets sit on the Votes and Disputes pages.
 * Pure, so it can be tested without a wallet or a chain.
 *
 * A market stays until it is settled or refunded on the market contract (SETTLED, REFUNDABLE or CANCELLED):
 * - Votes: closed markets whose result is not decided by a dispute, that closed in the last 7 days. That covers
 *   markets the bot has not sent to Verify yet, markets still voting (fewer than 3 of 5 matching votes), proposed
 *   results in their challenge window and decided results waiting to be settled.
 * - Disputes: every market whose proposed result was disputed and is not settled yet, however old.
 */

/** MarketManager.Status: CLOSED, DISPUTED and ARBITRATION are not settled yet. */
const UNSETTLED_MARKET_STATUSES = new Set([1, 2, 6]);
/** AssetOracleVerify.Status */
const QUESTION = { NONE: 0, VOTING: 1, PROPOSED: 2, DISPUTED: 3, FINAL: 4 } as const;

export const VOTES_WINDOW_MS = 7 * 24 * 3_600_000;

export type ValidationMarket = { id: bigint; question: string; closeTime: bigint; status: number };
export type ValidationQuestion = {
  status: number; outcome: number; challengedOutcome: number; proposedAt: bigint; challengePeriod: bigint;
  askedAt: bigint; disputeFiledAt: bigint;
};

export type ValidationStage = "not-asked" | "voting" | "proposed" | "decided" | "disputed";

export type ValidationRow = {
  market: ValidationMarket;
  questionId: bigint;
  question: ValidationQuestion | null;
  stage: ValidationStage;
};

export function isUnsettled(market: ValidationMarket): boolean {
  return UNSETTLED_MARKET_STATUSES.has(market.status);
}

/** Pure: where a not-yet-settled market stands on Verify. */
export function validationStage(market: ValidationMarket, question: ValidationQuestion | null): ValidationStage {
  if (market.status === 2 || market.status === 6) return "disputed";
  if (!question || question.status === QUESTION.NONE) return "not-asked";
  if (question.status === QUESTION.DISPUTED) return "disputed";
  if (question.status === QUESTION.PROPOSED) return "proposed";
  if (question.status === QUESTION.FINAL) return "decided";
  return "voting";
}

/** Pure: the Votes page and the Disputes page, oldest first. */
export function splitValidationRows(rows: readonly ValidationRow[], now = Date.now()): { votes: ValidationRow[]; disputes: ValidationRow[] } {
  const byClose = (a: ValidationRow, b: ValidationRow) => Number(a.market.closeTime - b.market.closeTime);
  const open = rows.filter((row) => isUnsettled(row.market));
  return {
    votes: open
      .filter((row) => row.stage !== "disputed" && Number(row.market.closeTime) * 1000 >= now - VOTES_WINDOW_MS)
      .sort(byClose),
    disputes: open.filter((row) => row.stage === "disputed").sort(byClose),
  };
}
