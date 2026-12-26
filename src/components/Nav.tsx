import type { LucideIcon } from "lucide-react";

export type Page =
  | "Home"
  /** A market's own page (/markets/12) and its verification page. The Markets list page was removed (22 Dec 2026). */
  | "Markets"
  | "Discover"
  | "Search"
  | "My Proposals"
  | "Portfolio"
  | "Claims"
  | "History"
  | "Referrals"
  | "Leaderboard"
  | "Ambassador"
  | "Admin"
  | "Market Creators"
  | "Support Admin"
  | "Validators"
  | "Verify"
  | "Guide"
  | "Settings"
  | "Terms of Service"
  | "Developers"
  | "Agents"
  | "Privacy"
  | "Contact"
  | "FAQ"
  | "Status"
  | "Treasury"
  /** The public track record (owner, 22 Dec 2026: linked only from the footer). */
  | "Track Record"
  | "Stats"
  /** Match cards (owner, 26 Dec 2026): one stake across every market of one game. */
  | "Match Cards"
  | "Not Found";

export type NavItem = {
  label: Page;
  icon: LucideIcon;
};

/** Claims and History are tabs of Portfolio, so the Portfolio item stays highlighted on them. */
export function isNavActive(page: Page, label: Page): boolean {
  return page === label || (label === "Portfolio" && (page === "Claims" || page === "History"));
}
