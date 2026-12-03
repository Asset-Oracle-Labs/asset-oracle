import type { MouseEvent } from "react";
import { CircleHelp } from "lucide-react";
import { NETWORK } from "../config/network";
import { SUPPORTED_CHAINS } from "../config/chains";
import { SITE } from "../config/site";
import type { Page } from "./Nav";
import "./Footer.css";
import InstallAppButton from "./InstallAppButton";

type FooterProps = {
  pathFor: (page: Page) => string;
  onNavigate: (page: Page) => void;
  onOpenHelp: () => void;
};

type FooterLink = { label: string; page: Page };

const columns: Array<{ title: string; links: FooterLink[] }> = [
  {
    title: "Product",
    links: [
      { label: "Markets", page: "Markets" },
      { label: "Referrals", page: "Referrals" },
      { label: "Developers", page: "Developers" },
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
];

const socials = [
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

export default function Footer({ pathFor, onNavigate, onOpenHelp }: FooterProps) {
  function go(event: MouseEvent<HTMLAnchorElement>, page: Page) {
    // Let the browser handle new-tab and modified clicks; otherwise move within the app.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onNavigate(page);
  }

  return (
    <footer className="site-footer">
      <div className="site-footer-main">
        <div className="site-footer-brand">
          <strong>ASSET ORACLE</strong>
          <p>Real-world truth, on-chain.</p>
          <span className="site-footer-network">
            <span className="site-footer-dot" aria-hidden="true" />
            {NETWORK.isTestnet ? "Testnet preview" : "Live"}
          </span>
          <div className="site-footer-partners" aria-label="Supported chains">
            <span>Supported chains</span>
            {SUPPORTED_CHAINS.map((chain) => (
              <a key={chain.chainId} href={chain.explorerUrl} target="_blank" rel="noopener noreferrer" title={`${chain.name} explorer`}>
                <img className="site-footer-chain-logo" src={chain.logo} alt="" width={22} height={22} loading="lazy" decoding="async" />
                <strong>{chain.name}</strong>
              </a>
            ))}
          </div>
          {/* Official partners: a quiet line for now; a logo row on the home page once there are a few. */}
          <div className="site-footer-partners is-compact" aria-label="Official partners">
            <span>Official partner</span>
            {partners.map((partner) => (
              <a key={partner.name} href={partner.href} target="_blank" rel="noopener noreferrer" title={partner.title}>
                <img src={partner.logo} srcSet={`${partner.logo} 1x, ${partner.logo2x} 2x`} alt="" width={22} height={27} loading="lazy" decoding="async" />
                <strong>{partner.name}</strong>
              </a>
            ))}
          </div>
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
                <a href={pathFor("Contact")} onClick={(event) => go(event, "Contact")}>Contact</a>
              </li>
              <li>
                <InstallAppButton />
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
        <div>
          <p>© {new Date().getFullYear()} {SITE.legalName}. Prediction markets carry risk. Nothing here is financial advice.</p>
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
