import type { LucideIcon } from "lucide-react";
import { navLabel } from "../i18n/t";

export type Page =
  | "Home"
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
  | "Stats"
  | "Not Found";

export type NavItem = {
  label: Page;
  icon: LucideIcon;
};

type NavProps = {
  items: NavItem[];
  page: Page;
  onNavigate: (page: Page) => void;
};

/** Claims and History are tabs of Portfolio, so the Portfolio item stays highlighted on them. */
export function isNavActive(page: Page, label: Page): boolean {
  return page === label || (label === "Portfolio" && (page === "Claims" || page === "History"));
}

export function DesktopNav({ items, page, onNavigate }: NavProps) {
  return (
    <nav className="desktop-navigation" aria-label="Main navigation">
      {items.map(({ label, icon: Icon }) => (
        <button
          className={isNavActive(page, label) ? "nav-link active" : "nav-link"}
          key={label}
          type="button"
          onClick={() => onNavigate(label)}
          aria-current={isNavActive(page, label) ? "page" : undefined}
        >
          <Icon size={17} />
          {navLabel(label)}
        </button>
      ))}
    </nav>
  );
}

export function MobileNav({ items, page, onNavigate }: NavProps) {
  return (
    <nav className="mobile-navigation" aria-label="Mobile navigation">
      {items.map(({ label, icon: Icon }) => (
        <button
          className={isNavActive(page, label) ? "nav-link active" : "nav-link"}
          key={label}
          type="button"
          onClick={() => onNavigate(label)}
          aria-current={isNavActive(page, label) ? "page" : undefined}
        >
          <Icon size={19} />
          {navLabel(label)}
        </button>
      ))}
    </nav>
  );
}
