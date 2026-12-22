import "./AccountMenu.css";
import { useEffect, useRef, useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useDisconnect } from "wagmi";
import { Check, ChevronDown, Copy } from "lucide-react";
import { MULTI_CHAIN } from "../config/switchableChains";
import { SITE } from "../config/site";
import { useWalletProfile } from "../data/queries";
import type { Page } from "./Nav";

/**
 * The wallet button in the header. Signed out: Connect wallet (RainbowKit's list). Signed in: @handle (or the short
 * address) opening a menu with the address and copy, Portfolio, Settings (language and currency), Docs, Terms and
 * Disconnect, as on Polymarket and Sight.
 */
export default function AccountMenu({ onNavigate }: { onNavigate: (page: Page) => void }) {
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
                {chain.hasIcon && chain.iconUrl ? <img src={chain.iconUrl} alt="" width={20} height={20} /> : (chain.name ?? "?").charAt(0)}
              </button>
            )}
            <SignedInMenu address={account.address} displayName={account.displayName} onNavigate={onNavigate} />
          </div>
        );
      }}
    </ConnectButton.Custom>
  );
}

function SignedInMenu({ address, displayName, onNavigate }: { address: string; displayName: string; onNavigate: (page: Page) => void }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { disconnect } = useDisconnect();
  const profile = useWalletProfile(address);
  const username = profile.data?.username;
  const box = useRef<HTMLDivElement>(null);
  const short = `${address.slice(0, 6)}…${address.slice(-4)}`;

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  async function copy() {
    try { await navigator.clipboard.writeText(address); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { setCopied(false); }
  }
  const go = (page: Page) => { setOpen(false); onNavigate(page); };

  return (
    <div className="account-menu-box" ref={box}>
      <button type="button" className="account-button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {username ? `@${username}` : displayName || short}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="account-dropdown" role="menu">
          <div className="account-dropdown-head">
            <strong>{username ? `@${username}` : "Your wallet"}</strong>
            <button type="button" className="account-copy" onClick={() => void copy()} aria-label={copied ? "Address copied" : "Copy address"}>
              <span>{short}</span>{copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            </button>
          </div>
          <button type="button" role="menuitem" onClick={() => go("Portfolio")}>Portfolio</button>
          <button type="button" role="menuitem" onClick={() => go("Leaderboard")}>Leaderboard</button>
          <button type="button" role="menuitem" onClick={() => go("Settings")}>Settings and language</button>
          <a role="menuitem" href={SITE.docsUrl} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>Docs</a>
          <button type="button" role="menuitem" onClick={() => go("Terms of Service")}>Terms</button>
          <button type="button" role="menuitem" className="account-disconnect" onClick={() => { setOpen(false); disconnect(); }}>Disconnect</button>
        </div>
      )}
    </div>
  );
}
