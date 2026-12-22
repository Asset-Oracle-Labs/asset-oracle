import { LOGO_HEADER_SRC } from "../assets/logoData";
import BrandWordmark from "./BrandWordmark";
import type { Page, NavItem } from "./Nav";
import type { WalletConnection } from "../hooks/useWalletStatus";
import NotificationBell from "./NotificationBell";
import AccountMenu from "./AccountMenu";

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
};

/**
 * The header: the logo, the bell and the wallet button, whose menu holds every page (owner, 22 Dec 2026: the old row
 * of page links and the phone menu button moved into it).
 */
export default function Header({
  page,
  navItems,
  wallet,
  onNavigate,
  onOpenMarketById,
}: HeaderProps) {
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

        <div className="header-actions">
          <NotificationBell address={wallet?.address} onNavigate={onNavigate} onOpenMarket={(id) => onOpenMarketById ? onOpenMarketById(id) : onNavigate("Discover")} />
          <AccountMenu items={navItems} page={page} onNavigate={onNavigate} />
        </div>
      </header>
  );
}