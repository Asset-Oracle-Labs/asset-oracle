import owlletLogo from "../assets/owllet.png";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, Copy, X } from "lucide-react";
import {
  bitgetWallet,
  coinbaseWallet,
  imTokenWallet,
  metaMaskWallet,
  okxWallet,
  tokenPocketWallet,
  trustWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { SITE_URL } from "../config/env";
import { insideTelegram } from "../utils/telegramMiniApp";
import "./ConnectWalletSheet.css";

/** Event the wallet popup's "Wallet not connecting? Click here" link sends to open this sheet. */
export const OPEN_IN_WALLET_EVENT = "asset-oracle:open-in-wallet";

type OpenInWalletSheetProps = {
  open: boolean;
  onClose: () => void;
};

type WalletIcon = string | (() => Promise<string>);

type WalletBrowserLink = {
  name: string;
  href: string;
  /** The wallet's own logo, the same one the main wallet list shows. */
  icon: WalletIcon;
  iconBackground?: string;
};

const projectId =
  import.meta.env.VITE_REOWN_PROJECT_ID || "31b59192af5764277976dd36db7754ba";

/** Takes the logo from the wallet's own RainbowKit entry, so this sheet matches the main wallet list. */
function logoOf(wallet: { iconUrl: WalletIcon; iconBackground: string }): Pick<WalletBrowserLink, "icon" | "iconBackground"> {
  return { icon: wallet.iconUrl, iconBackground: wallet.iconBackground };
}

/**
 * Links that open this page inside a wallet's own browser. If the wallet is installed, the phone opens it with
 * Asset Oracle loaded; if not, the link leads to the wallet's download page (TokenPocket and imToken only open
 * when the app is installed). Inside the wallet there is nothing to switch back from: connecting, signing and
 * switching network all happen in one place.
 */
function walletBrowserLinks(pageUrl: string): WalletBrowserLink[] {
  const encoded = encodeURIComponent(pageUrl);
  const withoutProtocol = pageUrl.replace(/^https?:\/\//, "");
  return [
    // Owllet's App Link opens its Discover browser on this page, or offers the Play Store when it is not installed.
    { name: "Owllet", href: `https://owlletapp.com/open?url=${encoded}`, icon: owlletLogo, iconBackground: "#000000" },
    { name: "MetaMask", href: `https://metamask.app.link/dapp/${withoutProtocol}`, ...logoOf(metaMaskWallet({ projectId })) },
    { name: "Trust Wallet", href: `https://link.trustwallet.com/open_url?coin_id=60&url=${encoded}`, ...logoOf(trustWallet({ projectId })) },
    { name: "OKX Wallet", href: `https://www.okx.com/download?deeplink=${encodeURIComponent(`okx://wallet/dapp/url?dappUrl=${encoded}`)}`, ...logoOf(okxWallet({ projectId })) },
    { name: "Bitget Wallet", href: `https://bkcode.vip?action=dapp&url=${encoded}`, ...logoOf(bitgetWallet({ projectId })) },
    { name: "Coinbase Wallet", href: `https://go.cb-w.com/dapp?cb_url=${encoded}`, ...logoOf(coinbaseWallet({ appName: "Asset Oracle" })) },
    { name: "TokenPocket", href: `tpdapp://open?params=${encodeURIComponent(JSON.stringify({ url: pageUrl }))}`, ...logoOf(tokenPocketWallet({ projectId })) },
    { name: "imToken", href: `imtokenv2://navigate/DappView?url=${encoded}`, ...logoOf(imTokenWallet({ projectId })) },
  ];
}

/** A wallet's logo; shows the first letter while it loads or if it cannot load. */
function WalletLogo({ icon, name, background }: { icon: WalletIcon; name: string; background?: string }) {
  const [src, setSrc] = useState<string | undefined>(typeof icon === "string" ? icon : undefined);

  useEffect(() => {
    let live = true;
    if (typeof icon === "string") {
      setSrc(icon);
    } else {
      icon().then((url) => { if (live) setSrc(url); }).catch(() => undefined);
    }
    return () => { live = false; };
    // The logo of a wallet never changes while the sheet is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  return (
    <span className="cw-wallet-logo" style={background ? { background } : undefined} aria-hidden="true">
      {src ? <img src={src} alt="" width={32} height={32} loading="lazy" onError={() => setSrc(undefined)} /> : name.charAt(0)}
    </span>
  );
}

/** "Wallet not connecting?": open Asset Oracle directly inside the wallet app instead. */
export default function ConnectWalletSheet({ open, onClose }: OpenInWalletSheetProps) {
  const [copied, setCopied] = useState(false);
  const pageUrl = typeof window === "undefined" ? SITE_URL : window.location.href;
  // Inside Telegram only https links can open a wallet app, so TokenPocket and imToken (app-only links) are left out.
  const wallets = useMemo(() => walletBrowserLinks(pageUrl).filter((wallet) => !insideTelegram() || wallet.href.startsWith("https://")), [pageUrl]);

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
          {wallets.map((wallet) => (
            <a key={wallet.name} className="cw-wallet-link" href={wallet.href} rel="noopener noreferrer">
              <WalletLogo icon={wallet.icon} name={wallet.name} background={wallet.iconBackground} />
              <span className="cw-wallet-name">{wallet.name}</span>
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
