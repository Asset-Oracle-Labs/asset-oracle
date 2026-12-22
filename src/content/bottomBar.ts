import type { Page } from "../components/Nav";

/** The bottom bar on phones (owner, 22 Dec 2026), in order. Pure, so it is easy to test. */
export const BOTTOM_BAR_KEYS = ["Home", "Discover", "Search", "Fund", "Portfolio"] as const;
export type BottomBarItem = typeof BOTTOM_BAR_KEYS[number];

// Pages that sit under Portfolio, so its button stays lit there.
const PORTFOLIO_PAGES: readonly Page[] = ["Portfolio", "Claims", "History", "Stats", "Leaderboard"];

/** The button that is lit for a page, if any. Fund is lit while its sheet is open. */
export function activeBarItem(page: Page, fundOpen: boolean): BottomBarItem | null {
  if (fundOpen) return "Fund";
  if (page === "Home" || page === "Discover" || page === "Search") return page;
  if (PORTFOLIO_PAGES.includes(page)) return "Portfolio";
  return null;
}
