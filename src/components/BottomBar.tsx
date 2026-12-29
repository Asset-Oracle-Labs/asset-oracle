import { CircleUserRound, Compass, House, Search, Wallet, type LucideIcon } from "lucide-react";
import type { Page } from "./Nav";
import { activeBarItem, type BottomBarItem } from "../content/bottomBar";
import "./BottomBar.css";

export const BOTTOM_BAR_ITEMS: ReadonlyArray<{ key: BottomBarItem; icon: LucideIcon }> = [
  { key: "Home", icon: House },
  { key: "Discover", icon: Compass },
  { key: "Search", icon: Search },
  { key: "Fund", icon: Wallet },
  { key: "Portfolio", icon: CircleUserRound },
];

/**
 * The bottom bar on phones (owner, 22 Dec 2026): Home, Discover, Search, Fund and Portfolio, each with its icon.
 * Every button shows its name under its icon (tester feedback, 29 Dec 2026: icons alone, such as Fund's wallet and
 * Portfolio's person, were hard to tell apart); the button you are on is the filled one.
 */
export default function BottomBar({ page, fundOpen, onNavigate, onFund }: { page: Page; fundOpen: boolean; onNavigate: (page: Page) => void; onFund: () => void }) {
  const active = activeBarItem(page, fundOpen);
  return (
    <nav className="bottom-bar" aria-label="Main">
      {BOTTOM_BAR_ITEMS.map(({ key, icon: Icon }) => {
        const on = active === key;
        return (
          <button
            key={key}
            type="button"
            className={on ? "bottom-bar-item is-on" : "bottom-bar-item"}
            aria-label={key}
            aria-current={on && key !== "Fund" ? "page" : undefined}
            aria-haspopup={key === "Fund" ? "dialog" : undefined}
            onClick={() => (key === "Fund" ? onFund() : onNavigate(key))}
          >
            <Icon size={22} strokeWidth={on ? 2.4 : 1.8} aria-hidden="true" />
            <span>{key}</span>
          </button>
        );
      })}
    </nav>
  );
}
