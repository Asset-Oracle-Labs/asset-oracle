import { useState } from "react";
import { categoryRing } from "../utils/positionFilters";
import { useQuery } from "@tanstack/react-query";
import { Award, BarChart3, Flame, Share2, Target } from "lucide-react";
import { isAddress } from "viem";
import { useAccount } from "wagmi";
import { getWalletStats } from "../markets/marketApi";
import "./sitePages.css";
import "../components/engagement/engagement.css";
import "./milestone4Pages.css";
import { NETWORK } from "../config/network";
import PointsCard from "../components/PointsCard";
import { statsByCategory } from "../utils/statsCategories";

const short = (wallet: string) => `${wallet.slice(0, 6)}…${wallet.slice(-4)}`;
/** Ring colours, told apart by lightness as well as hue. */
const RING_COLOURS = ["#12D9F5", "#F59E5B", "#00B8A9", "#B57BFF", "#63F3FF", "#8DA9B3", "#7BD88F", "#FF7A90"];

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
  // By the Home categories (owner, 22 Dec 2026): Crypto, Sports, RWA, Economics, Culture, Weather and Community.
  const byCategory = data ? statsByCategory(data) : [];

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
            shows them only for someone else's stats link. Your own practice balance (mainnet) comes after Best calls. */}
        {!own && <div className="stats-cards">
          <article><span><Target size={15} aria-hidden="true" /> Win rate</span><strong>{data.winRate === null ? "–" : `${data.winRate}%`}</strong><p>{data.wins} of {data.settled} results right</p></article>
          <article><span><BarChart3 size={15} aria-hidden="true" /> Predictions</span><strong>{data.predictions}</strong><p>{data.predictions - data.settled} still open or refunded</p></article>
          <article><span><Flame size={15} aria-hidden="true" /> Streak</span><strong>{data.currentStreak}</strong><p>Best: {data.bestStreak} in a row</p></article>
          {!NETWORK.isTestnet && <article><span><Award size={15} aria-hidden="true" /> Practice</span><strong>{data.practice.balance.toLocaleString()}</strong><p>{data.practice.wins} of {data.practice.settled} practice picks right</p></article>}
        </div>}

        {!own && <section className="stats-section">
          <h2>Badges</h2>
          {data.badges.length === 0 ? <p className="m4-note">No badges yet: make a first prediction.</p> : (
            <ul className="stats-badges">{data.badges.map((badge) => <li key={badge.id}><strong>{badge.label}</strong><span>{badge.detail}</span></li>)}</ul>
          )}
        </section>}

        {own && data.bestCalls.length === 0 && byCategory.length === 0 && (
          <p className="m4-note">Your results by category and best calls show here once your predictions settle. Win rate, streak and badges are on Overview.</p>
        )}

        {/* Order on your own My stats (owner, 22 Dec 2026): By category, then Points (moved here from Overview), then Best calls. */}
        {byCategory.length > 0 && (
          <section className="stats-section">
            <h2>By category</h2>
            {(() => {
              const ring = categoryRing(byCategory.map((item) => ({ category: item.label, settled: item.settled })));
              if (ring.length === 0) return null;
              return (
                <div className="stats-ring">
                  <svg width="120" height="120" viewBox="0 0 42 42" role="img" aria-label={ring.map((segment) => `${segment.category} ${Math.round(segment.share)}%`).join(", ")}>
                    {ring.map((segment, index) => (
                      <circle key={segment.category} cx="21" cy="21" r="15.9155" fill="none" strokeWidth="6" stroke={RING_COLOURS[index % RING_COLOURS.length]} strokeDasharray={segment.dashArray} strokeDashoffset={segment.dashOffset} />
                    ))}
                  </svg>
                  <ul className="stats-ring-legend">
                    {ring.map((segment, index) => (
                      <li key={segment.category}><span className="stats-ring-dot" style={{ background: RING_COLOURS[index % RING_COLOURS.length] }} aria-hidden="true" />{segment.category} {Math.round(segment.share)}%</li>
                    ))}
                  </ul>
                </div>
              );
            })()}
            <ul className="stats-list stats-category-list">
              {byCategory.map((item) => (
                <li key={item.label}>
                  <span>{item.label}</span>
                  <strong>{item.wins} of {item.settled} right</strong>
                  {item.subcategories.length > 0 && (
                    <span className="stats-subcats">
                      {item.subcategories.map((sub) => <span key={sub.key} className="stats-subcat">{sub.label} <b>{sub.wins}/{sub.settled}</b></span>)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {own && <PointsCard address={wallet} />}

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

        {own && !NETWORK.isTestnet && <div className="stats-cards">
          <article><span><Award size={15} aria-hidden="true" /> Practice</span><strong>{data.practice.balance.toLocaleString()}</strong><p>{data.practice.wins} of {data.practice.settled} practice picks right</p></article>
        </div>}
      </>}
    </section>
  );
}
