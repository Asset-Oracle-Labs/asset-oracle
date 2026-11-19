import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, Copy, X } from "lucide-react";
import { SITE_URL } from "../config/env";
import { OWLLET_PLAY_STORE_URL } from "../walletConnect";
import "./ConnectWalletSheet.css";

/** Event the wallet popup's "Wallet not connecting? Click here" link sends to open this sheet. */
export const OPEN_IN_WALLET_EVENT = "asset-oracle:open-in-wallet";

type OpenInWalletSheetProps = {
  open: boolean;
  onClose: () => void;
};

/**
 * Links that open this page inside a wallet's own browser. If the wallet is installed, the phone opens it with
 * Asset Oracle loaded; if not, the link leads to the wallet's download page. Inside the wallet there is nothing to
 * switch back from: connecting, signing and switching network all happen in one place.
 */
function walletBrowserLinks(pageUrl: string): Array<{ name: string; href: string }> {
  const encoded = encodeURIComponent(pageUrl);
  const withoutProtocol = pageUrl.replace(/^https?:\/\//, "");
  return [
    { name: "MetaMask", href: `https://metamask.app.link/dapp/${withoutProtocol}` },
    { name: "Trust Wallet", href: `https://link.trustwallet.com/open_url?coin_id=60&url=${encoded}` },
    { name: "OKX Wallet", href: `https://www.okx.com/download?deeplink=${encodeURIComponent(`okx://wallet/dapp/url?dappUrl=${encoded}`)}` },
    // Until Owllet shares the link that opens a website inside its browser, this opens its store page.
    { name: "Owllet", href: OWLLET_PLAY_STORE_URL },
    { name: "Bitget Wallet", href: `https://bkcode.vip?action=dapp&url=${encoded}` },
    { name: "Coinbase Wallet", href: `https://go.cb-w.com/dapp?cb_url=${encoded}` },
  ];
}

/** "Wallet not connecting?": open Asset Oracle directly inside the wallet app instead. */
export default function ConnectWalletSheet({ open, onClose }: OpenInWalletSheetProps) {
  const [copied, setCopied] = useState(false);
  const pageUrl = typeof window === "undefined" ? SITE_URL : window.location.href;

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(SITE_URL);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return createPortal(
    <div className="cw-backdrop" onClick={onClose}>
      <section className="cw-sheet" role="dialog" aria-modal="true" aria-labelledby="cw-title" onClick={(event) => event.stopPropagation()}>
        <header className="cw-header">
          <div>
            <h2 id="cw-title">Open Asset Oracle in your wallet</h2>
            <p>Tap your wallet. Asset Oracle opens inside it, ready to connect.</p>
          </div>
          <button type="button" className="cw-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>

        <div className="cw-wallet-grid">
          {walletBrowserLinks(pageUrl).map((wallet) => (
            <a key={wallet.name} className="cw-wallet-link" href={wallet.href} rel="noopener noreferrer">
              {wallet.name}
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ))}
        </div>
        <button type="button" className="cw-copy" onClick={() => void copyLink()}>
          <Copy size={14} aria-hidden="true" />
          {copied ? "Link copied. Paste it in your wallet's browser." : `Another wallet? Copy ${SITE_URL.replace(/^https?:\/\//, "")}`}
        </button>

        <p className="cw-safety">Never share your recovery phrase or private keys. Asset Oracle will never ask for them.</p>
      </section>
    </div>,
    document.body,
  );
}
