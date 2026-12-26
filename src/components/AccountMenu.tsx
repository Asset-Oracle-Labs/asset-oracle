import "./AccountMenu.css";
import { useEffect, useRef, useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useDisconnect } from "wagmi";
import { Check, ChevronDown, Copy } from "lucide-react";
import { MULTI_CHAIN } from "../config/switchableChains";
import { ASSET_CHAIN_BADGE, ASSET_CHAIN_ID } from "../config/chains";
import { SITE } from "../config/site";
import { useWalletProfile } from "../data/queries";
import { isNavActive, type NavItem, type Page } from "./Nav";
import { menuPages } from "../content/accountMenu";
import { navLabel } from "../i18n/t";

/**
 * The wallet button in the header, and the site's one menu (owner, 22 Dec 2026: the old row of page links moved in
 * here and Markets was removed). Signed out: only Connect wallet (RainbowKit's list); there is no menu until a wallet
 * is connected (owner, 22 Dec 2026). Signed in: @handle (or the short address) opening the menu with the address and
 * copy, every page this wallet can open, Settings (language and currency), Docs, Terms and Disconnect, as on
 * Polymarket and Sight.
 */
type MenuProps = { items: NavItem[]; page: Page; onNavigate: (page: Page) => void };

export default function AccountMenu({ items, page, onNavigate }: MenuProps) {
  return (
    <ConnectButton.Custom>
      {({ account, chain, mounted, openConnectModal, openChainModal }) => {
        const ready = mounted;
        if (!ready) return <div className="account-menu" aria-hidden="true" style={{ visibility: "hidden" }} />;
        if (!account) {
          return <button type="button" className="account-connect" onClick={openConnectModal}>Connect wallet</button>;
        }
        return (
          <div className="account-menu">
            {MULTI_CHAIN && chain && (
              <button type="button" className="account-chain" onClick={openChainModal} aria-label={`Network: ${chain.name ?? "unknown"}. Change network`}>
                {chain.id === ASSET_CHAIN_ID
                  ? <img className="is-home" src={ASSET_CHAIN_BADGE} alt="" width={28} height={28} />
                  : chain.hasIcon && chain.iconUrl ? <img src={chain.iconUrl} alt="" width={20} height={20} /> : (chain.name ?? "?").charAt(0)}
              </button>
            )}
            <MenuBox items={items} page={page} onNavigate={onNavigate} wallet={{ address: account.address, displayName: account.displayName }} />
          </div>
        );
      }}
    </ConnectButton.Custom>
  );
}

function MenuBox({ items, page, onNavigate, wallet }: MenuProps & { wallet: { address: string; displayName: string } }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  const go = (next: Page) => { setOpen(false); onNavigate(next); };

  return (
    <div className="account-menu-box" ref={box}>
      <WalletButton address={wallet.address} displayName={wallet.displayName} open={open} onToggle={() => setOpen(!open)} />
      {open && (
        <div className="account-dropdown" role="menu">
          <WalletHead address={wallet.address} />
          {menuPages(items).map((label) => (
            <button key={label} type="button" role="menuitem" className={isNavActive(page, label) ? "is-current" : undefined}
              aria-current={isNavActive(page, label) ? "page" : undefined} onClick={() => go(label)}>{navLabel(label)}</button>
          ))}
          <button type="button" role="menuitem" className={page === "Settings" ? "is-current" : undefined} onClick={() => go("Settings")}>Settings and language</button>
          <a role="menuitem" href={SITE.docsUrl} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>Docs</a>
          <button type="button" role="menuitem" onClick={() => go("Terms of Service")}>Terms</button>
          <DisconnectItem onDone={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

function WalletButton({ address, displayName, open, onToggle }: { address: string; displayName: string; open: boolean; onToggle: () => void }) {
  const profile = useWalletProfile(address);
  const username = profile.data?.username;
  const short = `${address.slice(0, 6)}…${address.slice(-4)}`;
  return (
    <button type="button" className="account-button" aria-haspopup="menu" aria-expanded={open} onClick={onToggle}>
      {username ? `@${username}` : displayName || short}
      <ChevronDown size={16} aria-hidden="true" />
    </button>
  );
}

function WalletHead({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  const profile = useWalletProfile(address);
  const username = profile.data?.username;
  const short = `${address.slice(0, 6)}…${address.slice(-4)}`;
  async function copy() {
    try { await navigator.clipboard.writeText(address); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { setCopied(false); }
  }
  return (
    <div className="account-dropdown-head">
      <strong>{username ? `@${username}` : "Your wallet"}</strong>
      <button type="button" className="account-copy" onClick={() => void copy()} aria-label={copied ? "Address copied" : "Copy address"}>
        <span>{short}</span>{copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      </button>
    </div>
  );
}

function DisconnectItem({ onDone }: { onDone: () => void }) {
  const { disconnect } = useDisconnect();
  return <button type="button" role="menuitem" className="account-disconnect" onClick={() => { onDone(); disconnect(); }}>Disconnect</button>;
}
