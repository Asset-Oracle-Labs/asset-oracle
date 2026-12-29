import { LOGO_HEADER_SRC } from "../assets/logoData";
import BrandWordmark from "./BrandWordmark";
import type { Page, NavItem } from "./Nav";
import type { WalletConnection } from "../hooks/useWalletStatus";
import NotificationBell from "./NotificationBell";
import AccountMenu from "./AccountMenu";
import { BOTTOM_BAR_ITEMS } from "./BottomBar";
import { activeBarItem } from "../content/bottomBar";
import { navLabel } from "../i18n/t";

type HeaderProps = {
  page: Page;
  navItems: NavItem[];
  wallet: WalletConnection | null;
  walletBusy: boolean;
  onNavigate: (page: Page) => void;
  onConnect: () => void;
  onOpenAccount: () => void;
  onDisconnect: () => void;
  onOpenMarketById?: (marketId: number) => void;
  /** The phone bar's places as links on a computer (tester feedback, 29 Dec 2026). Off in a validator's or creator's workspace. */
  showPageLinks?: boolean;
  fundOpen?: boolean;
  onFund?: () => void;
};

/**
 * The header: the logo, the bell and the wallet button, whose menu holds every page (owner, 22 Dec 2026: the old row
 * of page links and the phone menu button moved into it). On a computer the phone bar is hidden, so the header also
 * shows its five places, Home, Discover, Search, Fund and Portfolio, signed in or not (tester feedback, 29 Dec 2026:
 * signed out, the footer was the only way to reach them).
 */
export default function Header({
  page,
  navItems,
  wallet,
  onNavigate,
  onOpenMarketById,
  showPageLinks = false,
  fundOpen = false,
  onFund,
}: HeaderProps) {
  const lit = activeBarItem(page, fundOpen);
  return (
      <header className="header">
        <button
          className="brand"
          type="button"
          onClick={() => onNavigate("Home")}
          aria-label="Go to Asset Oracle home"
        >
          <img
            className="brand-logo"
            src={LOGO_HEADER_SRC}
            width="40"
            height="38"
            alt="Asset Oracle"
          />
          <BrandWordmark className="brand-wordmark" />
        </button>

        {showPageLinks && (
          <nav className="desktop-navigation header-page-links" aria-label="Pages">
            {BOTTOM_BAR_ITEMS.map(({ key, icon: Icon }) => {
              const on = lit === key;
              return (
                <button
                  key={key}
                  type="button"
                  className={on ? "nav-link active" : "nav-link"}
                  aria-current={on && key !== "Fund" ? "page" : undefined}
                  aria-haspopup={key === "Fund" ? "dialog" : undefined}
                  onClick={() => (key === "Fund" ? onFund?.() : onNavigate(key))}
                >
                  <Icon size={16} aria-hidden="true" />
                  {navLabel(key)}
                </button>
              );
            })}
          </nav>
        )}

        <div className="header-actions">
          <NotificationBell address={wallet?.address} onNavigate={onNavigate} onOpenMarket={(id) => onOpenMarketById ? onOpenMarketById(id) : onNavigate("Discover")} />
          <AccountMenu items={navItems} page={page} onNavigate={onNavigate} />
        </div>
      </header>
  );
}