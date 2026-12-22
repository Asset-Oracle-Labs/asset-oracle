import { useRef, type MouseEvent } from "react";
import { CircleHelp } from "lucide-react";
import { NETWORK } from "../config/network";
import { SITE } from "../config/site";
import type { Page } from "./Nav";
import "./Footer.css";
import { usePauseOffscreen } from "../hooks/usePauseOffscreen";

type FooterProps = {
  pathFor: (page: Page) => string;
  onNavigate: (page: Page) => void;
  /** Milestone 4: the public track record (at the bottom of Discover). */
  onOpenTrackRecord?: () => void;
  onOpenHelp: () => void;
};

type FooterLink = { label: string; page: Page };

const columns: Array<{ title: string; links: FooterLink[] }> = [
  {
    title: "Product",
    links: [
      { label: "Discover", page: "Discover" },
      { label: "Referrals", page: "Referrals" },
      { label: "Developers", page: "Developers" },
      // The Ambassador page is linked only here, so people who apply came looking for it (owner, 21 Dec 2026).
      { label: "Ambassadors", page: "Ambassador" },
      // Connect your AI is mainnet only (owner, 21 Dec 2026).
      ...(NETWORK.isTestnet ? [] : [{ label: "Connect your AI", page: "Agents" as Page }]),
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms of Service", page: "Terms of Service" },
      { label: "Privacy", page: "Privacy" },
    ],
  },
];

const partners = [
  { name: "AssetClaw", title: "AssetClaw, official partner of Asset Oracle", href: "https://app.assetclaw.xyz", logo: "/partners/assetclaw.webp", logo2x: "/partners/assetclaw@2x.webp" },
  { name: "Owllet Pay", title: "Owllet Pay, official partner of Asset Oracle", href: "https://owlletapp.com", logo: "/partners/owllet.webp", logo2x: "/partners/owllet@2x.webp" },
  { name: "Shalom", title: "Shalom, official partner of Asset Oracle", href: "https://x.com/Shalom_Token", logo: "/partners/shalom.webp", logo2x: "/partners/shalom@2x.webp" },
];

/**
 * Chains and partners are shown on mainnet only (owner, 21 Dec 2026); the testnet footer shows neither.
 * Chains: one slim bar beside the copyright line, Asset Chain first as the home network, then each other chain
 * this site runs on, each linking to its explorer. Adding a chain adds one cell to the bar.
 * Kept at its original size (owner, 22 Dec 2026: the 20% larger version was too big).
 */
type Chain = { name: string; href: string; title: string; logo: string };
const homeChain: Chain = { name: "Asset Chain", href: NETWORK.explorerUrl, title: "Asset Chain explorer", logo: "/partners/assetchain-mark.webp" };
const otherChains: Chain[] = [
  { name: "BNB Smart Chain", href: "https://bscscan.com", title: "BNB Smart Chain explorer", logo: "/partners/bnbchain-mark.webp" },
  { name: "Base", href: "https://basescan.org", title: "Base explorer", logo: "/partners/base-square-blue.svg" },
];

function ChainBar() {
  return (
    <div className="site-footer-chains" aria-label="Networks Asset Oracle runs on">
      <a className="site-footer-chain site-footer-chain-home" href={homeChain.href} target="_blank" rel="noopener noreferrer" title={homeChain.title}>
        <img src={homeChain.logo} alt="" width={30} height={30} loading="lazy" decoding="async" />
        <span className="site-footer-chain-home-text">
          <span className="site-footer-chain-label">Home network</span>
          <strong>{homeChain.name}</strong>
        </span>
      </a>
      {otherChains.map((chain) => (
        <a key={chain.name} className="site-footer-chain" href={chain.href} target="_blank" rel="noopener noreferrer" title={chain.title}>
          <img src={chain.logo} alt="" width={16} height={16} loading="lazy" decoding="async" />
          <span>{chain.name}</span>
        </a>
      ))}
    </div>
  );
}

/**
 * Partners: a thin band across the top of the footer that keeps sliding right to left in an endless loop. The track
 * holds the list several times (copies after the first hidden from screen readers), so moving it by half brings it
 * back exactly where it started. Hover or a held finger pauses it; "reduce motion" keeps it still.
 */
/** Enough copies that one half of the band is always wider than a wide screen (cells are 190px). */
const PARTNER_COPIES = Math.max(1, Math.ceil(11 / Math.max(1, partners.length)));
/** About 2.4 seconds per logo, so the speed feels the same as more partners join. */
const PARTNER_SECONDS = Math.max(20, Math.round(partners.length * PARTNER_COPIES * 2.4));

function PartnerBand() {
  // The band stands still while it is off-screen (most of the time: it sits at the very bottom of every page).
  const band = useRef<HTMLDivElement>(null);
  usePauseOffscreen(band);
  return (
    <div className="site-footer-partners" ref={band}>
      <h2 className="site-footer-partners-title">Official partners</h2>
      <div className="site-footer-partners-window" style={{ ["--partner-seconds" as string]: `${PARTNER_SECONDS}s` }}>
        <div className="site-footer-partners-track">
          {Array.from({ length: PARTNER_COPIES * 2 }, (_, copy) => partners.map((partner) => (
            <a key={`${copy}-${partner.name}`} className="site-footer-partner" href={partner.href} target="_blank" rel="noopener noreferrer" title={partner.title}
              tabIndex={copy > 0 ? -1 : undefined} aria-hidden={copy > 0 || undefined}>
              <img src={partner.logo} srcSet={`${partner.logo} 1x, ${partner.logo2x} 2x`} alt="" width={28} height={28} loading="lazy" decoding="async" />
              <span>{partner.name}</span>
            </a>
          )))}
        </div>
      </div>
    </div>
  );
}
const socials = [
  {
    label: "GitHub",
    title: "Visit Asset Oracle Labs on GitHub",
    href: "https://github.com/Asset-Oracle-Labs",
    path: "M12 .5C5.65 .5.5 5.65.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.3.8-.6v-2.1c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1.1-.8.1-.8.1-.8 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.6-.3-5.3-1.3-5.3-5.8 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0C17.5 6.1 18.5 6.4 18.5 6.4c.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.5-2.7 5.5-5.3 5.8.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z",
  },
  {
    label: "X",
    title: "Follow Asset Oracle on X",
    href: SITE.social.x,
    path: "M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-8-7 8H1.9l7.3-8.4L1.3 2h6.5l4.4 7.4L18.9 2Zm-1.1 17.9h1.7L6.8 4H5L17.8 19.9Z",
  },
  {
    label: "Telegram",
    title: "Join Asset Oracle on Telegram",
    href: SITE.social.telegram,
    path: "M21.9 3.4 18.7 20c-.2 1.2-.9 1.5-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L6.1 13.6l-5-1.6c-1.1-.3-1.1-1.1.2-1.6L20.8 2c.9-.3 1.7.2 1.1 1.4Z",
  },
  {
    label: "Discord",
    title: "Join Asset Oracle on Discord",
    href: SITE.social.discord,
    path: "M19.7 5.2A18 18 0 0 0 15.3 4l-.5 1a16 16 0 0 0-5.6 0l-.5-1a18 18 0 0 0-4.4 1.2C1.5 9.4.7 13.5 1.1 17.5a18 18 0 0 0 5.4 2.7l1.2-2a11 11 0 0 1-1.9-.9l.5-.4a13 13 0 0 0 11.4 0l.5.4a11 11 0 0 1-1.9.9l1.2 2a18 18 0 0 0 5.4-2.7c.5-4.6-.8-8.7-3.2-12.3ZM8.8 14.7c-1.1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Zm6.4 0c-1.1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Z",
  },

];

export default function Footer({ pathFor, onNavigate, onOpenHelp, onOpenTrackRecord }: FooterProps) {
  function go(event: MouseEvent<HTMLAnchorElement>, page: Page) {
    // Let the browser handle new-tab and modified clicks; otherwise move within the app.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onNavigate(page);
  }

  return (
    <footer className="site-footer">
      {!NETWORK.isTestnet && <PartnerBand />}
      <div className="site-footer-main">
        <div className="site-footer-brand">
          <strong>ASSET ORACLE</strong>
          <p>Real-world truth, on-chain.</p>
          <span className="site-footer-network">
            <span className="site-footer-dot" aria-hidden="true" />
            {NETWORK.isTestnet ? "Testnet preview" : "Live"}
          </span>
        </div>

        <nav className="site-footer-links" aria-label="Footer">
          {columns.slice(0, 1).map((column) => (
            <div className="site-footer-column" key={column.title}>
              <h2>{column.title}</h2>
              <ul>
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a href={pathFor(link.page)} onClick={(event) => go(event, link.page)}>{link.label}</a>
                  </li>
                ))}
                {onOpenTrackRecord && (
                  <li>
                    <a href="/discover/track-record" onClick={(event) => {
                      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                      event.preventDefault();
                      onOpenTrackRecord();
                    }}>Track record</a>
                  </li>
                )}
                <li><a href={pathFor("Treasury")} onClick={(event) => go(event, "Treasury")}>How fees work</a></li>
                <li><a href={pathFor("Status")} onClick={(event) => go(event, "Status")}>Status</a></li>
              </ul>
            </div>
          ))}
          <div className="site-footer-column">
            <h2>Support</h2>
            <ul>
              <li>
                <a href={SITE.docsUrl} target="_blank" rel="noopener noreferrer">Docs</a>
              </li>
              <li>
                <button type="button" onClick={onOpenHelp}><CircleHelp size={14} aria-hidden="true" /> Help</button>
              </li>
              <li>
                <a href={pathFor("FAQ")} onClick={(event) => go(event, "FAQ")}>FAQ</a>
              </li>
              <li>
                <a href={pathFor("Contact")} onClick={(event) => go(event, "Contact")}>Contact</a>
              </li>
            </ul>
          </div>
          {columns.slice(1).map((column) => (
            <div className="site-footer-column" key={column.title}>
              <h2>{column.title}</h2>
              <ul>
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a href={pathFor(link.page)} onClick={(event) => go(event, link.page)}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="site-footer-bottom">
        <div className="site-footer-bottom-text">
          {!NETWORK.isTestnet && <ChainBar />}
          <p>© {new Date().getFullYear()} {SITE.legalName}. {NETWORK.isTestnet
            ? "Testnet: test tokens only, with no real value. Nothing here is financial advice."
            : "Prediction markets carry risk. Nothing here is financial advice."}</p>
        </div>
        <div className="site-footer-socials" aria-label="Official social channels">
          {socials.map((social) => (
            <a key={social.label} href={social.href} target="_blank" rel="noopener noreferrer" aria-label={social.title} title={social.title}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={social.path} /></svg>
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
