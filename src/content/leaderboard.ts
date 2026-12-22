import type { BoardCategory, BoardPeriod } from "../markets/marketApi";

/** The Leaderboard's tabs (owner, 22 Dec 2026). Pure, so tests can read them. */
export const BOARD_PERIOD_TABS: ReadonlyArray<{ key: BoardPeriod; label: string }> = [
  { key: "week", label: "This week" },
  { key: "season", label: "This season" },
  { key: "all", label: "All time" },
];

export const BOARD_CATEGORY_TABS: ReadonlyArray<{ key: BoardCategory; label: string }> = [
  { key: "all", label: "All" },
  { key: "crypto", label: "Crypto" },
  { key: "sports", label: "Sports" },
  { key: "rwa", label: "RWA" },
  { key: "economics", label: "Economics" },
  { key: "weather", label: "Weather" },
];
