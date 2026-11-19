import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, Copy, Globe, QrCode, Smartphone, X } from "lucide-react";
import { SITE_URL } from "../config/env";
import "./ConnectWalletSheet.css";

type ConnectWalletSheetProps = {
  open: boolean;
  onClose: () => void;
  /** Opens the wallet list (RainbowKit). */
  onChooseWallet: () => void;
};

/**
 * Links that open this page inside a wallet's own browser. Inside the wallet there is nothing to redirect: the
 * wallet is already there, so connecting, signing and switching network happen in one place.
 */
function walletBrowserLinks(pageUrl: string): Array<{ name: string; href: string }> {
  const encoded = encodeURIComponent(pageUrl);
  const withoutProtocol = pageUrl.replace(/^https?:\/\//, "");
  return [
    { name: "MetaMask", href: `https://metamask.app.link/dapp/${withoutProtocol}` },
    { name: "Trust Wallet", href: `https://link.trustwallet.com/open_url?coin_id=60&url=${encoded}` },
    { name: "OKX Wallet", href: `https://www.okx.com/download?deeplink=${encodeURIComponent(`okx://wallet/dapp/url?dappUrl=${encoded}`)}` },
    { name: "Coinbase Wallet", href: `https://go.cb-w.com/dapp?cb_url=${encoded}` },
  ];
}

const GET_A_WALLET = [
  { name: "Owllet", note: "Made for Africa", href: "https://play.google.com/store/apps/details?id=com.fomowl.owllet" },
  { name: "MetaMask", note: "Android and iPhone", href: "https://metamask.io/download/" },
  { name: "Trust Wallet", note: "Android and iPhone", href: "https://trustwallet.com/download" },
];

/**
 * The phone browser's "Connect wallet" sheet: the wallet list first, then the two ways that always work when a
 * wallet does not come back to the browser (open the site inside the wallet, or scan a QR code on a computer),
 * then where to get a wallet. Shown only in an ordinary phone browser; desktops and wallet browsers go straight
 * to the wallet list.
 */
export default function ConnectWalletSheet({ open, onClose, onChooseWallet }: ConnectWalletSheetProps) {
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
            <h2 id="cw-title">Connect your wallet</h2>
            <p>Your wallet opens, you approve, and you come back here.</p>
          </div>
          <button type="button" className="cw-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>

        <button type="button" className="cw-primary" onClick={() => { onClose(); onChooseWallet(); }}>
          <Smartphone size={19} aria-hidden="true" />
          Choose your wallet app
        </button>

        <div className="cw-section">
          <div className="cw-section-title">
            <Globe size={16} aria-hidden="true" />
            <h3>Wallet not coming back? Open Asset Oracle inside it</h3>
          </div>
          <p>The most reliable way on a phone. Everything happens inside your wallet, with no switching back and forth.</p>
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
        </div>

        <div className="cw-section">
          <div className="cw-section-title">
            <QrCode size={16} aria-hidden="true" />
            <h3>On a computer? Scan a QR code</h3>
          </div>
          <p>Open Asset Oracle on your computer, choose your wallet, and scan the code with your phone.</p>
        </div>

        <div className="cw-section">
          <div className="cw-section-title"><h3>No wallet yet?</h3></div>
          <div className="cw-get-list">
            {GET_A_WALLET.map((wallet) => (
              <a key={wallet.name} className="cw-get" href={wallet.href} target="_blank" rel="noopener noreferrer">
                <strong>{wallet.name}</strong>
                <span>{wallet.note}</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>

        <p className="cw-safety">Never share your recovery phrase or private keys. Asset Oracle will never ask for them.</p>
      </section>
    </div>,
    document.body,
  );
}
