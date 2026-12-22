/** Pure helpers for the Portfolio positions filters and the My stats category ring. */

import type { WalletPositionRecord } from "../markets/marketApi";
import { describePosition } from "./positionStatus";

export type PositionState = "All" | "Open" | "Resolved";
export type PositionSort = "Newest" | "Value";
export type PositionFilter = { state: PositionState; sort: PositionSort; query: string; hideSmall: boolean };

/** Pure: what a position is worth for sorting and "Hide under $1": its payout once settled, else its stake. */
export function positionValue(position: WalletPositionRecord): number {
  const view = describePosition(position);
  if (view.phase !== "open" && view.payoutAmount !== null) return view.payoutAmount;
  const stake = Number.parseFloat(position.yesStake || "0") + Number.parseFloat(position.noStake || "0");
  return Number.isFinite(stake) ? stake : 0;
}

/** Pure: the positions to show for a filter, and how many "Hide under $1" left out. */
export function filterPositions(positions: readonly WalletPositionRecord[], filter: PositionFilter): { shown: WalletPositionRecord[]; hiddenSmall: number } {
  const query = filter.query.trim().toLowerCase();
  const matching = positions.filter((position) => {
    const phase = describePosition(position).phase;
    if (filter.state === "Open" && phase !== "open") return false;
    if (filter.state === "Resolved" && phase === "open") return false;
    if (query && !position.question.toLowerCase().includes(query) && !String(position.marketId).includes(query)) return false;
    return true;
  });
  const kept = filter.hideSmall ? matching.filter((position) => positionValue(position) >= 1) : matching;
  const newest = (a: WalletPositionRecord, b: WalletPositionRecord) =>
    new Date(b.timestamp ?? 0).getTime() - new Date(a.timestamp ?? 0).getTime() || b.marketId - a.marketId;
  const shown = kept.slice().sort(filter.sort === "Value" ? (a, b) => positionValue(b) - positionValue(a) || newest(a, b) : newest);
  return { shown, hiddenSmall: matching.length - kept.length };
}

export type RingSegment = { category: string; share: number; dashArray: string; dashOffset: number };

/** Pure: donut segments (circumference 100) for each category's share of settled predictions, largest first. */
export function categoryRing(categories: ReadonlyArray<{ category: string; settled: number }>): RingSegment[] {
  const total = categories.reduce((sum, item) => sum + Math.max(0, item.settled), 0);
  if (total <= 0) return [];
  let start = 0;
  return categories
    .filter((item) => item.settled > 0)
    .slice()
    .sort((a, b) => b.settled - a.settled)
    .map((item) => {
      const share = (item.settled / total) * 100;
      // Start at 12 o'clock (offset 25) and go clockwise.
      const segment = { category: item.category, share, dashArray: `${share.toFixed(3)} ${(100 - share).toFixed(3)}`, dashOffset: Number((25 - start).toFixed(3)) };
      start += share;
      return segment;
    });
}
