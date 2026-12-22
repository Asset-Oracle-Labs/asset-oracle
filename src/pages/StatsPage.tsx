import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Award, BarChart3, Flame, Share2, Target } from "lucide-react";
import { isAddress } from "viem";
import { useAccount } from "wagmi";
import { getWalletStats } from "../markets/marketApi";
import "./sitePages.css";
import "../components/engagement/engagement.css";
import "./milestone4Pages.css";
import { NETWORK } from "../config/network";

const short = (wallet: string) => `${wallet.slice(0, 6)}…${wallet.slice(-4)}`;
const categoryName = (category: string) => (category === "RWA" ? "RWA" : category);

/** Milestone 5 "My stats": anyone's public prediction record (/stats?wallet=0x…), or your own when connected. */
export default function StatsPage({ onOpenMarket }: { onOpenMarket: (marketId: string) => void }) {
  const { address } = useAccount();
  // Read once: the site may tidy the address bar after the first render.
  const [fromUrl] = useState(() => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("wallet") ?? "" : ""));
  const wallet = isAddress(fromUrl) ? fromUrl : address ?? "";
  const own = Boolean(address && wallet.toLowerCase() === address.toLowerCase());
  const stats = useQuery({ queryKey: ["wallet-stats", wallet.toLowerCase()], queryFn: () => getWalletStats(wallet), enabled: isAddress(wallet) });
  const [shared, setShared] = useState("");
  const data = stats.data;

  async function share() {
    if (!data) return;
    const link = `${window.location.origin}/stats?wallet=${data.wallet}`;
    const text = `My Asset Oracle record: ${data.wins} of ${data.settled} right${data.winRate !== null ? ` (${data.winRate}%)` : ""}, best streak ${data.bestStreak}.`;
    try {
      if (navigator.share) await navigator.share({ title: "My Asset Oracle stats", text, url: link });
      else { await navigator.clipboard.writeText(`${text} ${link}`); setShared("Link copied."); }
    } catch { /* closed the share sheet */ }
  }

  if (!isAddress(wallet)) {
    return <section className="page-section terms-page"><div className="empty-state"><h3>Connect your wallet</h3><p>Connect a wallet to see your stats, or open someone's stats link.</p></div></section>;
  }
  return (
    <section className="page-section terms-page stats-page">
      <div className="terms-hero">
        <div className="terms-hero-icon"><BarChart3 size={25} aria-hidden="true" /></div>
        <span className="eyebrow">ASSET ORACLE · {own ? "MY STATS" : "STATS"}</span>
        <h1>{own ? "My stats" : short(wallet)}</h1>
        <p>Every prediction on the current contract, read from the chain.</p>
        {data && <button type="button" className="primary-button stats-share" onClick={() => void share()}><Share2 size={16} aria-hidden="true" /> Share</button>}
        {shared && <p role="status">{shared}</p>}
      </div>

      {stats.isLoading && <p className="m4-note">Loading stats…</p>}
      {stats.isError && <div className="empty-state" role="alert"><h3>Stats unavailable</h3><p>Try again in a minute.</p></div>}
      {data && <>
        {/* Your own win rate, predictions, streak and badges are on Portfolio's Overview (owner, 22 Dec 2026), so this tab
            shows them only for someone else's stats link. */}
        {(!own || !NETWORK.isTestnet) && <div className="stats-cards">
          {!own && <article><span><Target size={15} aria-hidden="true" /> Win rate</span><strong>{data.winRate === null ? "–" : `${data.winRate}%`}</strong><p>{data.wins} of {data.settled} results right</p></article>}
          {!own && <article><span><BarChart3 size={15} aria-hidden="true" /> Predictions</span><strong>{data.predictions}</strong><p>{data.predictions - data.settled} still open or refunded</p></article>}
          {!own && <article><span><Flame size={15} aria-hidden="true" /> Streak</span><strong>{data.currentStreak}</strong><p>Best: {data.bestStreak} in a row</p></article>}
          {!NETWORK.isTestnet && <article><span><Award size={15} aria-hidden="true" /> Practice</span><strong>{data.practice.balance.toLocaleString()}</strong><p>{data.practice.wins} of {data.practice.settled} practice picks right</p></article>}
        </div>}

        {!own && <section className="stats-section">
          <h2>Badges</h2>
          {data.badges.length === 0 ? <p className="m4-note">No badges yet: make a first prediction.</p> : (
            <ul className="stats-badges">{data.badges.map((badge) => <li key={badge.id}><strong>{badge.label}</strong><span>{badge.detail}</span></li>)}</ul>
          )}
        </section>}

        {own && data.bestCalls.length === 0 && data.categories.length === 0 && (
          <p className="m4-note">Your best calls and results by category show here once your predictions settle. Win rate, streak and badges are on Overview.</p>
        )}

        {data.bestCalls.length > 0 && (
          <section className="stats-section">
            <h2>Best calls</h2>
            <ul className="stats-list">
              {data.bestCalls.map((call) => (
                <li key={call.marketId}>
                  <button type="button" onClick={() => onOpenMarket(call.marketId)}>{call.question}</button>
                  <span>{call.side} · only {call.crowdWithYou}% of the crowd agreed</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {data.categories.length > 0 && (
          <section className="stats-section">
            <h2>By category</h2>
            <ul className="stats-list">
              {data.categories.map((item) => <li key={item.category}><span>{categoryName(item.category)}</span><strong>{item.wins} of {item.settled}</strong></li>)}
            </ul>
          </section>
        )}
      </>}
    </section>
  );
}
