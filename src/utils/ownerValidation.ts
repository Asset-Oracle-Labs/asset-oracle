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

/**
 * Admin › Validation › Stuck or late (owner, 19 Dec 2026): every market past its close or result time that has no
 * result yet, the latest first, with where it is stuck.
 * - Still OPEN on the market contract after its close time: the bot has not closed it (late from the close time).
 * - Otherwise late from its result time (the proposal's resolution time, from the backend). When that time is not
 *   known, the close time is used.
 * A market leaves once it is settled or refunded on the market contract.
 */
export type LateStage = "not-closed" | ValidationStage;

export type LateRow = {
  market: ValidationMarket;
  /** The Verify row, for markets closed on the contract; null for a market still open. */
  row: ValidationRow | null;
  stage: LateStage;
  dueMs: number;
  /** Whether the due time is the result time from the backend or the market's close time. */
  dueFrom: "result" | "close";
  lateMs: number;
};

/** A few minutes for the bot to act before a market counts as late. */
export const LATE_GRACE_MS = 15 * 60_000;

export const LATE_STAGE_LABEL: Record<LateStage, string> = {
  "not-closed": "Not closed yet",
  "not-asked": "Not sent to Verify yet",
  voting: "Waiting on votes",
  proposed: "Challenge window",
  decided: "Awaiting settlement",
  disputed: "Disputed",
};

/** Pure: the Stuck or late list, the latest first. */
export function lateMarkets(
  openMarkets: readonly ValidationMarket[],
  rows: readonly ValidationRow[],
  resultTimes: Readonly<Record<string, string>>,
  now = Date.now(),
): LateRow[] {
  const late: LateRow[] = [];
  for (const market of openMarkets) {
    if (market.status !== 0) continue;
    const dueMs = Number(market.closeTime) * 1000;
    if (now - dueMs >= LATE_GRACE_MS) late.push({ market, row: null, stage: "not-closed", dueMs, dueFrom: "close", lateMs: now - dueMs });
  }
  for (const row of rows) {
    if (!isUnsettled(row.market)) continue;
    const closeMs = Number(row.market.closeTime) * 1000;
    const result = Date.parse(resultTimes[row.market.id.toString()] ?? "");
    const dueMs = Number.isFinite(result) ? Math.max(result, closeMs) : closeMs;
    if (now - dueMs < LATE_GRACE_MS) continue;
    late.push({ market: row.market, row, stage: row.stage, dueMs, dueFrom: Number.isFinite(result) ? "result" : "close", lateMs: now - dueMs });
  }
  return late.sort((a, b) => b.lateMs - a.lateMs || Number(a.market.id - b.market.id));
}

/** Pure: how late, in words: "45 min", "3 h 20 min", "2 days 4 h". */
export function lateFor(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `${days} day${days === 1 ? "" : "s"}${hours ? ` ${hours} h` : ""}`;
  if (hours > 0) return `${hours} h${mins ? ` ${mins} min` : ""}`;
  return `${mins} min`;
}
