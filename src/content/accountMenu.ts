import type { NavItem, Page } from "../components/Nav";

/**
 * The pages in the menu: the wallet's own pages in their usual order (Home, Discover, My Proposals, Portfolio,
 * Leaderboard, Referrals, then its role's pages), with Portfolio and Leaderboard added for team wallets, which the menu
 * always offered. Developers comes right after Referrals (owner, 26 Dec 2026), or after the rest where a wallet has
 * no Referrals line. Settings has its own line further down. Pure, so it is easy to test.
 */
export function menuPages(items: readonly NavItem[]): Page[] {
  const pages = items.map((item) => item.label).filter((label) => label !== "Settings" && label !== "Markets");
  for (const always of ["Portfolio", "Leaderboard"] as const) if (!pages.includes(always)) pages.push(always);
  if (!pages.includes("Developers")) {
    const afterReferrals = pages.indexOf("Referrals") + 1;
    pages.splice(afterReferrals > 0 ? afterReferrals : pages.length, 0, "Developers");
  }
  return pages;
}
