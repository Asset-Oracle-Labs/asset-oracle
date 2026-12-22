import type { NavItem, Page } from "../components/Nav";

/**
 * The pages in the menu: the wallet's own pages in their usual order (Home, Discover, My Proposals, Portfolio,
 * Leaderboard, Referrals, then its role's pages), with Portfolio and Leaderboard added for team wallets, which the menu
 * always offered. Settings has its own line further down. Pure, so it is easy to test.
 */
export function menuPages(items: readonly NavItem[]): Page[] {
  const pages = items.map((item) => item.label).filter((label) => label !== "Settings" && label !== "Markets");
  for (const always of ["Portfolio", "Leaderboard"] as const) if (!pages.includes(always)) pages.push(always);
  return pages;
}
