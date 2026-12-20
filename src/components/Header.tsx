import { ConnectButton } from "@rainbow-me/rainbowkit";
import { LOGO_HEADER_SRC } from "../assets/logoData";
import BrandWordmark from "./BrandWordmark";
import { Menu, X } from "lucide-react";
import type { Page, NavItem } from "./Nav";
import { DesktopNav, MobileNav } from "./Nav";
import type { WalletConnection } from "../hooks/useWalletStatus";
import NotificationBell from "./NotificationBell";
import { MULTI_CHAIN } from "../config/switchableChains";

type HeaderProps = {
  page: Page;
  navItems: NavItem[];
  wallet: WalletConnection | null;
  walletBusy: boolean;
  mobileMenuOpen: boolean;
  onNavigate: (page: Page) => void;
  onConnect: () => void;
  onOpenAccount: () => void;
  onDisconnect: () => void;
  onToggleMobileMenu: () => void;
  onOpenMarketById?: (marketId: number) => void;
};

export default function Header({
  page,
  navItems,
  wallet,
  mobileMenuOpen,
  onNavigate,
  onToggleMobileMenu,
  onOpenMarketById,
}: HeaderProps) {
  return (
    <>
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

        <DesktopNav
          items={navItems}
          page={page}
          onNavigate={onNavigate}
        />

        <div className="header-actions">
          <NotificationBell address={wallet?.address} onNavigate={onNavigate} onOpenMarket={(id) => onOpenMarketById ? onOpenMarketById(id) : onNavigate("Markets")} />
          <ConnectButton
            // Mainnet: a network button beside the wallet opens the list of Asset Chain, BNB Smart Chain and Base.
            chainStatus={MULTI_CHAIN ? "icon" : "none"}
            accountStatus={{ smallScreen: "avatar", largeScreen: "full" }}
            showBalance={false}
          />

          <button
            className="mobile-menu-button"
            type="button"
            onClick={onToggleMobileMenu}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <MobileNav
          items={navItems}
          page={page}
          onNavigate={onNavigate}
        />
      )}
    </>
  );
}