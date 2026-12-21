import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronDown } from "lucide-react";
import { navLabel } from "../i18n/t";

export type Page =
  | "Home"
  | "Markets"
  | "My Proposals"
  | "Portfolio"
  | "Claims"
  | "History"
  | "Referrals"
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

export function BottomNav({ items, page, onNavigate }: NavProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  // Four primary destinations; remaining destinations live in More.
  const primaryLabels: Page[] = [
    "Home",
    "Markets",
    "My Proposals",
    "Portfolio",
  ];

  // A role workspace (validator or creator wallet) has no Home: all its pages go up front. The Support admin's
  // workspace also lists Markets (view only), which must not push its own page into More.
  const workspaceOnly = !items.some((item) => item.label === "Home");
  const primaryItems = workspaceOnly
    ? items
    : items.filter((item) => primaryLabels.includes(item.label));

  const moreItems = workspaceOnly
    ? []
    : items.filter((item) => !primaryLabels.includes(item.label));

  function selectPage(nextPage: Page) {
    setMoreOpen(false);
    onNavigate(nextPage);
  }

  return (
    <>
      <nav className="bottom-navigation" aria-label="Quick navigation">
        {primaryItems.map(({ label, icon: Icon }) => (
          <button
            className={
              isNavActive(page, label) ? "bottom-nav-link active" : "bottom-nav-link"
            }
            key={label}
            type="button"
            onClick={() => selectPage(label)}
            aria-current={isNavActive(page, label) ? "page" : undefined}
          >
            <Icon size={19} />
            <span>{navLabel(label)}</span>
          </button>
        ))}

        {moreItems.length > 0 && <button
          className={
            moreOpen || moreItems.some((item) => item.label === page)
              ? "bottom-nav-link active"
              : "bottom-nav-link"
          }
          type="button"
          onClick={() => setMoreOpen((open) => !open)}
          aria-expanded={moreOpen}
          aria-label="More navigation options"
        >
          <ChevronDown size={19} />
          <span>{navLabel("More")}</span>
        </button>}
      </nav>

      {moreOpen && moreItems.length > 0 && (
        <>
          <button
            className="more-sheet-backdrop"
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMoreOpen(false)}
          />
          <section
            className="more-navigation-sheet"
            aria-label="More navigation"
          >
            <div className="more-sheet-heading">
              <strong>More</strong>
              <button
                className="text-action"
                type="button"
                onClick={() => setMoreOpen(false)}
              >
                Close
              </button>
            </div>

            {moreItems.map(({ label, icon: Icon }) => (
              <button
                className={isNavActive(page, label) ? "nav-link active" : "nav-link"}
                key={label}
                type="button"
                onClick={() => selectPage(label)}
              >
                <Icon size={19} />
                {navLabel(label)}
              </button>
            ))}
          </section>
        </>
      )}
    </>
  );
}
