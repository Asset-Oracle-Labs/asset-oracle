import type { WalletHistoryRecord, WalletPositionRecord } from "../markets/marketApi";
import { describePosition } from "./positionStatus";

/**
 * The new Portfolio (owner, 22 Dec 2026): profit and loss over time, trading volume, open positions and markets
 * played, all from the wallet's own positions and history (the same account data the positions list uses).
 */
export type PnlRange = "1d" | "7d" | "30d" | "all";
export const PNL_RANGES: ReadonlyArray<{ key: PnlRange; label: string; days: number | null }> = [
  { key: "1d", label: "1d", days: 1 },
  { key: "7d", label: "7d", days: 7 },
  { key: "30d", label: "30d", days: 30 },
  { key: "all", label: "All", days: null },
];

const num = (value: string | undefined | null) => {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) ? parsed : 0;
};
const keyOf = (managerAddress: string | undefined, marketId: number | string) => `${(managerAddress ?? "").toLowerCase()}:${marketId}`;

/** When each market's result reached the wallet: its MarketFinalized, else its claim or refund, else the stake time. */
function settledAt(position: WalletPositionRecord, history: readonly WalletHistoryRecord[]): number | null {
  const key = keyOf(position.managerAddress, position.marketId);
  const mine = history.filter((item) => keyOf(item.managerAddress, item.marketId) === key);
  const pick = (type: WalletHistoryRecord["type"]) => mine.find((item) => item.type === type)?.timestamp;
  const at = pick("MarketFinalized") ?? pick("Claimed") ?? pick("Refunded") ?? position.timestamp;
  const time = at ? Date.parse(at) : Number.NaN;
  return Number.isFinite(time) ? time : null;
}

export type PnlPoint = { at: number; value: number };
export type PnlSeries = { total: number; points: PnlPoint[]; results: number };

/**
 * Pure: the running profit and loss of settled positions inside the range, oldest first, starting at 0 at the
 * range's start, so the chart's last point is the range's total.
 */
export function pnlSeries(positions: readonly WalletPositionRecord[], history: readonly WalletHistoryRecord[], range: PnlRange, now = Date.now()): PnlSeries {
  const days = PNL_RANGES.find((item) => item.key === range)?.days ?? null;
  const from = days === null ? Number.NEGATIVE_INFINITY : now - days * 86_400_000;
  const settled = positions
    .map((position) => ({ profit: describePosition(position).profit, at: settledAt(position, history) }))
    .filter((item): item is { profit: number; at: number } => item.profit !== null && item.at !== null && item.at >= from && item.at <= now)
    .sort((a, b) => a.at - b.at);
  let running = 0;
  const points: PnlPoint[] = [{ at: days === null ? (settled[0]?.at ?? now) : from, value: 0 }];
  for (const item of settled) {
    running += item.profit;
    points.push({ at: item.at, value: running });
  }
  points.push({ at: now, value: running });
  return { total: running, points, results: settled.length };
}

/** Pure: an SVG line and filled area for the series, in a width × height box (the value 0 sits on the baseline). */
export function pnlPath(points: readonly PnlPoint[], width: number, height: number): { line: string; area: string; zeroY: number } {
  const first = points[0]?.at ?? 0;
  const last = points[points.length - 1]?.at ?? 1;
  const span = Math.max(1, last - first);
  const values = points.map((point) => point.value);
  const top = Math.max(0, ...values);
  const bottom = Math.min(0, ...values);
  const spread = Math.max(1e-9, top - bottom);
  const pad = 6;
  const y = (value: number) => (top === bottom ? height - pad : pad + ((top - value) / spread) * (height - pad * 2));
  const coords = points.map((point) => [((point.at - first) / span) * width, y(point.value)] as const);
  const line = coords.map(([x, yy], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${yy.toFixed(1)}`).join(" ");
  const zeroY = y(0);
  const area = `${line} L${width} ${zeroY.toFixed(1)} L0 ${zeroY.toFixed(1)} Z`;
  return { line, area, zeroY };
}

/** Pure: total staked (YES plus NO), open positions and markets played. */
export function tradingSummary(positions: readonly WalletPositionRecord[]): { volume: number; open: number; markets: number } {
  return {
    volume: positions.reduce((sum, position) => sum + num(position.yesStake) + num(position.noStake), 0),
    open: positions.filter((position) => describePosition(position).phase === "open").length,
    markets: new Set(positions.map((position) => keyOf(position.managerAddress, position.marketId))).size,
  };
}

/** Pure: "+$212.40", "−$10.00", "$0.00". */
export function signedDollars(value: number): string {
  const abs = Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return value > 0.004 ? `+$${abs}` : value < -0.004 ? `−$${abs}` : `$${abs}`;
}

export type BadgeTone = "cyan" | "gold" | "silver" | "bronze" | "diamond" | "green";
export type ShowcaseBadge = { id: string; label: string; detail: string; earned: boolean; mark: string; tone: BadgeTone };

/** The badges people can earn (backend services/engagementRules.ts badgesFor), in showcase order, with the point tiers. */
const BADGES: ReadonlyArray<Omit<ShowcaseBadge, "earned">> = [
  { id: "early-tester", label: "Early Tester", detail: "Tested Asset Oracle before mainnet: 5+ settled predictions", mark: "ET", tone: "cyan" },
  { id: "ambassador", label: "Ambassador", detail: "Official Asset Oracle ambassador", mark: "AM", tone: "cyan" },
  { id: "tier-bronze", label: "Bronze", detail: "100 all-time points", mark: "B", tone: "bronze" },
  { id: "tier-silver", label: "Silver", detail: "1,000 all-time points", mark: "S", tone: "silver" },
  { id: "tier-gold", label: "Gold", detail: "5,000 all-time points", mark: "G", tone: "gold" },
  { id: "tier-diamond", label: "Diamond", detail: "20,000 all-time points", mark: "D", tone: "diamond" },
  { id: "first", label: "First call", detail: "Made a first prediction", mark: "1", tone: "green" },
  { id: "regular", label: "Regular", detail: "10 predictions", mark: "10", tone: "green" },
  { id: "veteran", label: "Veteran", detail: "50 predictions", mark: "50", tone: "green" },
  { id: "hot", label: "Hot streak", detail: "3 wins in a row", mark: "3×", tone: "gold" },
  { id: "underdog", label: "Underdog", detail: "Won against a crowd of 70% or more", mark: "UD", tone: "green" },
  { id: "sharp", label: "Sharp", detail: "Right 60%+ of the time over 10+ results", mark: "60", tone: "cyan" },
  { id: "ace", label: "Category ace", detail: "5+ wins in one category", mark: "A", tone: "gold" },
  { id: "graduate", label: "Practice graduate", detail: "Practised, then predicted for real", mark: "PG", tone: "green" },
];
const TIER_MIN: Record<string, number> = { "tier-bronze": 100, "tier-silver": 1_000, "tier-gold": 5_000, "tier-diamond": 20_000 };

/** Pure: every badge, earned ones first (in showcase order), the rest greyed out. Ambassador shows only when earned. */
export function badgeShowcase(earnedIds: readonly string[], allTimePoints: number): ShowcaseBadge[] {
  const earned = new Set(earnedIds);
  const list = BADGES.map((badge) => ({
    ...badge,
    earned: badge.id in TIER_MIN ? allTimePoints >= TIER_MIN[badge.id] : earned.has(badge.id),
  })).filter((badge) => badge.id !== "ambassador" || badge.earned);
  return [...list.filter((badge) => badge.earned), ...list.filter((badge) => !badge.earned)];
}

/** Pure: the X post text for a PNL share. */
export function pnlShareText(total: number, range: PnlRange, winRate: number | null): string {
  const span = range === "all" ? "all time" : range === "1d" ? "the last day" : `the last ${range.replace("d", "")} days`;
  return `My Asset Oracle PNL for ${span}: ${signedDollars(total)}${winRate !== null ? `, right ${winRate}% of the time` : ""}.`;
}

/** Pure: the board's arrow text: "↑ 3", "↓ 1", "New" (no points a week ago) or "—". */
export function moveLabel(move: number | null): { text: string; tone: "up" | "down" | "same" | "new" } {
  if (move === null) return { text: "New", tone: "new" };
  if (move > 0) return { text: `↑ ${move}`, tone: "up" };
  if (move < 0) return { text: `↓ ${-move}`, tone: "down" };
  return { text: "—", tone: "same" };
}

/**
 * Your row on the leaderboard appears once (owner, 22 Dec 2026): marked You in its own place when it is in the list,
 * and pinned on top only when you are outside the list.
 */
export function boardRowsWithYou<Row extends { wallet: string }>(rows: Row[], you: Row | null): { pinned: Row | null; inList: boolean } {
  if (!you) return { pinned: null, inList: false };
  const inList = rows.some((row) => row.wallet.toLowerCase() === you.wallet.toLowerCase());
  return { pinned: inList ? null : you, inList };
}
